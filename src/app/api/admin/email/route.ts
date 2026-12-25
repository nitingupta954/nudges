import { authedRoute } from "@/server/http/route";
import { getEmailStatus } from "@/server/modules/email/email.client";

/** Whether Nudges can send email, and why not. */
export const GET = authedRoute("READ", () => getEmailStatus(), { roles: ["ADMIN"] });
