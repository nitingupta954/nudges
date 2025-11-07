import { authedRoute } from "@/server/http/route";
import { getPersonalizedNudgeController } from "@/server/modules/nudges/nudge.controller";

export const GET = authedRoute("READ", getPersonalizedNudgeController, { roles: ["MEMBER"] });
