import { authedRoute } from "@/server/http/route";
import { AI_COST_CONFIG, checkBudget, getTodaysUsageByUser, getUsageReport } from "@/server/modules/ai/ai.budget.service";
import { getAIStatus } from "@/server/modules/ai/ai.client";
import { getCacheStats } from "@/server/modules/ai/ai.cache.service";

/** Your own AI budget and usage. Admins also get platform-wide numbers. */
export const GET = authedRoute("READ", async (_req, user) => {
  const isAdmin = user.role === "ADMIN";
  const [budget, usage, platformUsage, topUsers, status] = await Promise.all([
    checkBudget(user.id),
    getUsageReport({ userId: user.id }),
    isAdmin ? getUsageReport() : null,
    isAdmin ? getTodaysUsageByUser() : null,
    isAdmin ? getAIStatus() : null,
  ]);
  return {
    success: true,
    data: {
      budget,
      limits: AI_COST_CONFIG.limits,
      usage,
      ...(isAdmin && { status, platform: { usage: platformUsage, topUsers, cache: getCacheStats() } }),
    },
  };
});
