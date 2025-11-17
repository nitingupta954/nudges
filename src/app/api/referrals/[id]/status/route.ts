import { authedRoute } from "@/server/http/route";
import { updateReferralController } from "@/server/modules/referrals/referral.controller";

export const PUT = authedRoute<{ id: string }>("WRITE", (req, user, { id }) => updateReferralController(req, id, user));
export const PATCH = PUT;
