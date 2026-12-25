/**
 * Sends email through Brevo's API, or through any SMTP server when there is
 * no Brevo key. Settings are read when needed, so tests can change them.
 */
import nodemailer from "nodemailer";

const BREVO_URL = "https://api.brevo.com/v3";
const TIMEOUT_MS = 12_000;
/** A problem is checked again sooner, so the warning goes away soon after it is fixed */
const STATUS_TTL_MS = { ready: 5 * 60_000, failing: 30_000 };

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
  fromName?: string;
  replyTo?: string;
  cc?: string;
  bcc?: string;
}

export interface EmailStatus {
  state: "off" | "ready" | "failing";
  provider?: "Brevo" | "SMTP";
  from?: string;
  reason?: string;
}

/** A failure described so that an administrator knows what to change. */
export class EmailError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailError";
  }
}

function settings() {
  const { BREVO_API_KEY, SMTP_HOST, SMTP_USER, SMTP_PASS, MAIL_FROM, SMTP_FROM } = process.env;
  const from = MAIL_FROM || SMTP_FROM || SMTP_USER || "";
  if (BREVO_API_KEY) return { provider: "Brevo" as const, apiKey: BREVO_API_KEY, from };
  if (SMTP_HOST && SMTP_USER && SMTP_PASS) return { provider: "SMTP" as const, host: SMTP_HOST, user: SMTP_USER, pass: SMTP_PASS, from };
  return null;
}

/** Without email, recruiters use their own mail app and administrators approve every new person. */
export function isEmailConfigured(): boolean {
  return Boolean(settings()?.from);
}

function explainBrevo(status: number, body: { code?: string; message?: string }): string {
  const message = body.message ?? "";
  if (/ip address/i.test(message)) {
    const ip = message.match(/IP address ([0-9a-f.:]+[0-9a-f])/i)?.[1];
    return `Brevo blocked this server's IP address${ip ? ` (${ip})` : ""}. Allow it in Brevo under Security, Authorized IPs.`;
  }
  if (status === 401) return "Brevo rejected the API key.";
  if (body.code === "not_enough_credits" || status === 402) return "The Brevo account has no email credits left.";
  if (/sender/i.test(message)) return "Brevo doesn't accept the sender address. Verify it in Brevo under Senders.";
  if (status === 403 || body.code === "permission_denied") return "Brevo hasn't turned on sending for this account yet.";
  if (status === 429) return "Brevo is limiting how many emails we can send.";
  return `Brevo refused the request (${status}).`;
}

async function brevo<T>(apiKey: string, path: string, body?: object): Promise<T> {
  const response = await fetch(BREVO_URL + path, {
    method: body ? "POST" : "GET",
    headers: { "api-key": apiKey, accept: "application/json", ...(body && { "content-type": "application/json" }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => {
    throw new EmailError("Brevo couldn't be reached.");
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new EmailError(explainBrevo(response.status, data));
  return data as T;
}

function smtp({ host, user, pass }: { host: string; user: string; pass: string }) {
  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: { user, pass },
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
  });
}

function explainSmtp(error: unknown): EmailError {
  const code = (error as { code?: string }).code;
  return new EmailError(code === "EAUTH" ? "The mail server rejected the user name or password." : "The mail server couldn't be reached or refused the email.");
}

/** Sends one email and returns its id. Not retried, so nobody gets the same email twice. */
export async function deliver(email: OutgoingEmail): Promise<string> {
  const config = settings();
  if (!config?.from) throw new EmailError("Email isn't set up.");
  const name = (email.fromName || process.env.MAIL_FROM_NAME || process.env.SMTP_FROM_NAME || "Nudges").slice(0, 70);
  try {
    let id: string;
    if (config.provider === "Brevo") {
      const { messageId } = await brevo<{ messageId: string }>(config.apiKey, "/smtp/email", {
        sender: { email: config.from, name },
        to: [{ email: email.to }],
        ...(email.cc && { cc: [{ email: email.cc }] }),
        ...(email.bcc && { bcc: [{ email: email.bcc }] }),
        ...(email.replyTo && { replyTo: { email: email.replyTo } }),
        subject: email.subject,
        textContent: email.text,
        htmlContent: email.html,
      });
      id = messageId;
    } else {
      const { to, cc, bcc, replyTo, subject, text, html } = email;
      const info = await smtp(config).sendMail({ from: { name, address: config.from }, to, cc, bcc, replyTo, subject, text, html }).catch((error) => {
        throw explainSmtp(error);
      });
      id = info.messageId;
    }
    remember();
    return id;
  } catch (error) {
    remember(error);
    throw error;
  }
}

// ---------- Status, for administrators ----------

let checked: { at: number; reason?: string } | null = null;

function remember(error?: unknown) {
  checked = { at: Date.now(), reason: error === undefined ? undefined : error instanceof EmailError ? error.message : "Email couldn't be sent." };
}

/** Brevo sends only from an address it has verified, or from any address at an authenticated domain. */
async function checkSender(apiKey: string, from: string) {
  const { senders = [] } = await brevo<{ senders?: { email: string; active: boolean }[] }>(apiKey, "/senders");
  if (senders.some((sender) => sender.active && sender.email.toLowerCase() === from.toLowerCase())) return;
  const { domains = [] } = await brevo<{ domains?: { domain_name: string; authenticated: boolean }[] }>(apiKey, "/senders/domains");
  if (domains.some((domain) => domain.authenticated && from.toLowerCase().endsWith(`@${domain.domain_name.toLowerCase()}`))) return;
  throw new EmailError(`${from} isn't a verified sender in Brevo.`);
}

/** Whether email works right now, checked at most every few minutes and without sending anything. */
export async function getEmailStatus(): Promise<EmailStatus> {
  const config = settings();
  if (!config) return { state: "off" };
  const { provider, from } = config;
  if (!from) return { state: "failing", provider, reason: "MAIL_FROM is missing, so there is no address to send from." };
  if (!checked || Date.now() - checked.at > STATUS_TTL_MS[checked.reason ? "failing" : "ready"]) {
    try {
      if (config.provider === "Brevo") await checkSender(config.apiKey, from);
      else await smtp(config).verify().catch((error) => { throw explainSmtp(error); });
      remember();
    } catch (error) {
      remember(error);
    }
  }
  return checked?.reason ? { state: "failing", provider, from, reason: checked.reason } : { state: "ready", provider, from };
}
