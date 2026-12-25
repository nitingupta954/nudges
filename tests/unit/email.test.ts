import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status });
const email = { to: "asha@example.com", subject: "Hello", text: "Hi", html: "Hi", replyTo: "riley@acme.example", fromName: "Riley" };

describe("sending through Brevo", () => {
  const fetchMock = vi.fn();
  let client: typeof import("@/server/modules/email/email.client");

  beforeEach(async () => {
    vi.resetModules();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("BREVO_API_KEY", "xkeysib-test");
    vi.stubEnv("MAIL_FROM", "jobs@acme.example");
    // Brevo comes first even when a mail server is set as well
    vi.stubEnv("SMTP_HOST", "smtp.example.com");
    client = await import("@/server/modules/email/email.client");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends the email with the recruiter as reply-to", async () => {
    fetchMock.mockResolvedValue(reply(201, { messageId: "<1@brevo>" }));
    expect(await client.deliver(email)).toBe("<1@brevo>");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init.headers["api-key"]).toBe("xkeysib-test");
    expect(JSON.parse(init.body)).toEqual({
      sender: { email: "jobs@acme.example", name: "Riley" }, to: [{ email: "asha@example.com" }], replyTo: { email: "riley@acme.example" },
      subject: "Hello", textContent: "Hi", htmlContent: "Hi",
    });
  });

  it("explains failures and never sends twice", async () => {
    const failures: [number, object, RegExp][] = [
      [401, { code: "unauthorized", message: "We have detected you are using an unrecognised IP address 2001:db8::1. If you performed this" }, /blocked this server's IP address \(2001:db8::1\)/],
      [401, { code: "unauthorized", message: "Key not found" }, /rejected the API key/],
      [400, { code: "invalid_parameter", message: "sender is not valid" }, /sender address/],
      [402, { code: "not_enough_credits" }, /no email credits/],
    ];
    for (const [status, body, reason] of failures) {
      fetchMock.mockReset().mockResolvedValue(reply(status, body));
      await expect(client.deliver(email)).rejects.toThrow(reason);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
    expect(await client.getEmailStatus()).toMatchObject({ state: "failing", provider: "Brevo" });
  });

  it("accepts a verified sender or an authenticated domain, and nothing else", async () => {
    const answers = (senders: object[], domains: object[]) => fetchMock.mockReset().mockImplementation(async (url: string) => reply(200, url.endsWith("/domains") ? { domains } : { senders }));
    answers([{ email: "other@acme.example", active: true }], []);
    expect(await client.getEmailStatus()).toMatchObject({ state: "failing", reason: expect.stringMatching(/isn't a verified sender/) });
    for (const [senders, domains] of [[[{ email: "Jobs@acme.example", active: true }], []], [[], [{ domain_name: "acme.example", authenticated: true }]]]) {
      vi.resetModules();
      answers(senders, domains);
      expect((await (await import("@/server/modules/email/email.client")).getEmailStatus()).state).toBe("ready");
    }
  });

  it("is off without settings", () => {
    for (const name of ["BREVO_API_KEY", "SMTP_HOST"]) vi.stubEnv(name, "");
    expect(client.isEmailConfigured()).toBe(false);
  });
});
