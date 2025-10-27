import { authedRoute } from "@/server/http/route";
import { getContactInsightsController } from "@/server/modules/users/user.controller";

export const POST = authedRoute("AI", (req) => getContactInsightsController(req));
