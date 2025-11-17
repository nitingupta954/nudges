import { authedRoute } from "@/server/http/route";
import { ValidationError } from "@/server/http/errors";
import {
  createReferralController,
  deleteReferralController,
  listReferralsController,
} from "@/server/modules/referrals/referral.controller";

export const GET = authedRoute("READ", listReferralsController);
export const POST = authedRoute("WRITE", createReferralController, { roles: ["MEMBER"] });

export const DELETE = authedRoute("WRITE", (req, user) => {
  const referralId = new URL(req.url).searchParams.get("referralId");
  if (!referralId) throw new ValidationError("referralId is required");
  return deleteReferralController(referralId, user);
});
