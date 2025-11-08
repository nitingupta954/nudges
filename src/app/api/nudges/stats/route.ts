import { authedRoute } from "@/server/http/route";
import { getNudgeStatsController } from "@/server/modules/nudges/nudge.controller";

export const GET = authedRoute("READ", getNudgeStatsController);
