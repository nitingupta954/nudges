import { authedRoute } from "@/server/http/route";
import { deleteReferralController, getReferralController } from "@/server/modules/referrals/referral.controller";

type Params = { id: string };

export const GET = authedRoute<Params>("READ", (_req, user, { id }) => getReferralController(id, user));
export const DELETE = authedRoute<Params>("WRITE", (_req, user, { id }) => deleteReferralController(id, user));
