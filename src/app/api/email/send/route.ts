import { authedRoute, parseBody } from "@/server/http/route";
import { ApiError, ForbiddenError } from "@/server/http/errors";
import { SendEmailSchema } from "@/server/http/validation";
import { isEmailConfigured, sendEmail } from "@/server/modules/email/email.service";
import { getReferralForUser, logReferralActivity } from "@/server/modules/referrals/referrals.service";

/** Email a referred candidate. Only the referral's own candidate can be addressed. */
export const POST = authedRoute("WRITE", async (req, user) => {
  const { to, subject, body, cc, referralId } = await parseBody(req, SendEmailSchema);
  const referral = await getReferralForUser(referralId, user);
  if (referral.candidateEmail.toLowerCase() !== to.toLowerCase()) {
    throw new ForbiddenError("The address doesn't match this referral's candidate");
  }
  if (!isEmailConfigured()) throw new ApiError("Email sending is not set up on this server", 503, "EMAIL_NOT_CONFIGURED");

  const result = await sendEmail(to, subject, body, { cc, replyTo: user.email, fromName: user.name });
  if (!result.success) {
    // Only administrators can act on the reason
    throw new ApiError(user.role === "ADMIN" ? `The email wasn't sent. ${result.error}` : "The email wasn't sent. Ask an administrator to check the email settings.", 502, "EMAIL_ERROR");
  };
  await logReferralActivity(referralId, "Email sent", user.id, subject);
  return { success: true, messageId: result.messageId, message: "Email sent successfully" };
}, { roles: ["RECRUITER", "ADMIN"] });
