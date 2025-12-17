import { authedRoute, parseBody } from "@/server/http/route";
import { AdminUpdateUsersSchema, AdminUserFiltersSchema } from "@/server/http/validation";
import { listUsers, updateUsers } from "@/server/modules/admin/admin.service";

export const GET = authedRoute(
  "READ",
  (req) => listUsers(AdminUserFiltersSchema.parse(Object.fromEntries(new URL(req.url).searchParams))),
  { roles: ["ADMIN"] }
);

export const PATCH = authedRoute(
  "WRITE",
  async (req, user) => updateUsers(user.id, await parseBody(req, AdminUpdateUsersSchema)),
  { roles: ["ADMIN"] }
);
