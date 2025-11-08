import { authedRoute } from "@/server/http/route";
import { logNudgeInteractionController } from "@/server/modules/nudges/nudge.controller";

export const POST = authedRoute("TRACK", logNudgeInteractionController);
