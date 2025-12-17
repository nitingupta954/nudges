import { authedRoute } from "@/server/http/route";
import { getOverview } from "@/server/modules/admin/admin.service";

export const GET = authedRoute("READ", () => getOverview(), { roles: ["ADMIN"] });
