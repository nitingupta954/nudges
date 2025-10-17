import { ApiError } from "@/server/http/errors";
import { authedRoute } from "@/server/http/route";
import { isEmailConfigured } from "@/server/modules/email/email.service";
import { sendVerificationEmail } from "@/server/modules/companies/membership.service";

/** Send the confirmation email again. */
export const POST = authedRoute("AUTH", async (_req, user) => {
  if (!isEmailConfigured()) throw new ApiError("Email sending is not set up on this server", 503, "EMAIL_NOT_CONFIGURED");
  const { success } = await sendVerificationEmail(user);
  if (!success) throw new ApiError("The email could not be sent", 502, "EMAIL_ERROR");
  return { sent: true };
}, { allowPending: true });
