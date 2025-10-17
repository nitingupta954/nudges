import { authedRoute } from "@/server/http/route";
import { getCurrentUserController, updateCurrentUserController } from "@/server/modules/users/user.controller";

export const GET = authedRoute("READ", (_req, user) => getCurrentUserController(user), { allowPending: true });
export const PATCH = authedRoute("WRITE", updateCurrentUserController, { allowPending: true });
