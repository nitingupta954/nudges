import { authedRoute } from "@/server/http/route";
import { getUserPreferencesController, updateUserPreferencesController } from "@/server/modules/users/user.controller";

export const GET = authedRoute("READ", getUserPreferencesController, { allowPending: true });
export const PUT = authedRoute("WRITE", updateUserPreferencesController, { allowPending: true });
export const PATCH = PUT;
