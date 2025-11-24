import { authedRoute, parseBody } from "@/server/http/route";
import type { AuthUser } from "@/server/auth/session";
import { EmailTemplateSchema } from "@/server/http/validation";
import { buildMailtoLink, getStatusEmail, isEmailConfigured } from "@/server/modules/email/email.service";
import { getReferralForUser } from "@/server/modules/referrals/referrals.service";

async function buildTemplate(input: unknown, user: AuthUser) {
  const { referralId, status, ...details } = EmailTemplateSchema.parse(input);
  const referral = await getReferralForUser(referralId, user);
  const { subject, body } = await getStatusEmail(status, {
    candidateName: referral.candidateName,
    candidateEmail: referral.candidateEmail,
    jobTitle: referral.job.title,
    companyName: referral.job.company,
    referrerName: referral.referrer.name,
    recruiterName: user.name,
    ...details,
  });
  const to = referral.candidateEmail;
  return {
    success: true,
    template: { to, subject, body, mailtoLink: buildMailtoLink(to, subject, body) },
    canSend: isEmailConfigured(),
  };
}

export const GET = authedRoute(
  "READ",
  (req, user) => buildTemplate(Object.fromEntries(new URL(req.url).searchParams), user),
  { roles: ["RECRUITER", "ADMIN"] }
);
export const POST = authedRoute(
  "READ",
  async (req, user) => buildTemplate(await parseBody(req, EmailTemplateSchema), user),
  { roles: ["RECRUITER", "ADMIN"] }
);
