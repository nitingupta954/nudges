import { authedRoute } from "@/server/http/route";
import { getMemberProfileController, updateMemberProfileController } from "@/server/modules/users/user.controller";

export const GET = authedRoute("READ", (_req, user) => getMemberProfileController(user), { allowPending: true });
export const PUT = authedRoute("WRITE", updateMemberProfileController, { allowPending: true });
