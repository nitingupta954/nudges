import { authedRoute } from "@/server/http/route";
import { getAchievements } from "@/server/modules/gamification/gamification.service";

export const GET = authedRoute("READ", (_req, user) => getAchievements(user.id));
