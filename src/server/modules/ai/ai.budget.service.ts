/**
 * AI Budget Manager
 * Records every AI call in the database and enforces daily spending limits,
 * both per user and across the whole platform.
 */

import { prisma } from "@/server/db/prisma";
import { getAIUser } from "./ai.context";

// ============================================
// COST CONFIGURATION (USD)
// ============================================

function envNumber(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return process.env[name] && Number.isFinite(value) && value >= 0 ? value : fallback;
}

export const AI_COST_CONFIG = {
  models: {
    "gpt-4o-mini": { inputCostPer1K: 0.00015, outputCostPer1K: 0.0006 },
    "text-embedding-3-small": { inputCostPer1K: 0.00002, outputCostPer1K: 0 },
  },
  limits: {
    /** Platform-wide spend per day */
    dailyBudget: envNumber("AI_DAILY_BUDGET", 10),
    /** Spend per user per day */
    userDailyBudget: envNumber("AI_USER_DAILY_BUDGET", 1),
    /** Platform-wide calls per rolling hour */
    hourlyRateLimit: envNumber("AI_HOURLY_CALL_LIMIT", 1000),
    /** Switch to the non-AI fallback once this share of a budget is used */
    fallbackThreshold: 0.9,
  },
};

export type AIModel = keyof typeof AI_COST_CONFIG.models;

export class AIBudgetExceededError extends Error {
  constructor(scope: "user" | "platform") {
    super(`AI ${scope} budget exceeded`);
    this.name = "AIBudgetExceededError";
  }
}

export interface BudgetStatus {
  withinBudget: boolean;
  dailySpend: number;
  remainingBudget: number;
  hourlyCallsRemaining: number;
  userDailySpend: number;
  userRemainingBudget: number;
  /** Which limit was hit, if any */
  exceeded: "user" | "platform" | null;
}

// ============================================
// PURE HELPERS
// ============================================

/** Models without a listed price, such as NVIDIA's free ones, count as 0; the hourly call limit still applies. */
export function estimateCost(model: string, inputTokens: number, outputTokens: number): number {
  const config = AI_COST_CONFIG.models[model as AIModel];
  if (!config) return 0;
  return (inputTokens / 1000) * config.inputCostPer1K + (outputTokens / 1000) * config.outputCostPer1K;
}

export function evaluateBudget(usage: {
  dailySpend: number;
  userDailySpend: number;
  hourlyCalls: number;
}): BudgetStatus {
  const { dailyBudget, userDailyBudget, hourlyRateLimit, fallbackThreshold } = AI_COST_CONFIG.limits;
  const hourlyCallsRemaining = Math.max(0, hourlyRateLimit - usage.hourlyCalls);

  let exceeded: BudgetStatus["exceeded"] = null;
  if (usage.dailySpend >= dailyBudget * fallbackThreshold || hourlyCallsRemaining === 0) {
    exceeded = "platform";
  } else if (usage.userDailySpend >= userDailyBudget * fallbackThreshold) {
    exceeded = "user";
  }

  return {
    withinBudget: exceeded === null,
    dailySpend: usage.dailySpend,
    remainingBudget: Math.max(0, dailyBudget - usage.dailySpend),
    hourlyCallsRemaining,
    userDailySpend: usage.userDailySpend,
    userRemainingBudget: Math.max(0, userDailyBudget - usage.userDailySpend),
    exceeded,
  };
}

export function startOfUtcDay(date: Date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

// ============================================
// BUDGET MANAGEMENT
// ============================================

export async function checkBudget(userId: string | null = getAIUser()): Promise<BudgetStatus> {
  const today = startOfUtcDay();
  const [platform, user, hourlyCalls] = await Promise.all([
    prisma.aIUsage.aggregate({ _sum: { cost: true }, where: { createdAt: { gte: today } } }),
    userId
      ? prisma.aIUsage.aggregate({ _sum: { cost: true }, where: { userId, createdAt: { gte: today } } })
      : null,
    prisma.aIUsage.count({ where: { createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } } }),
  ]);

  return evaluateBudget({
    dailySpend: platform._sum.cost ?? 0,
    userDailySpend: user?._sum.cost ?? 0,
    hourlyCalls,
  });
}

/** Throws AIBudgetExceededError when no further AI calls are allowed. */
export async function assertWithinBudget(): Promise<void> {
  const status = await checkBudget();
  if (status.exceeded) throw new AIBudgetExceededError(status.exceeded);
}

export async function recordUsage(
  operation: string,
  model: string,
  inputTokens: number,
  outputTokens: number
): Promise<void> {
  try {
    await prisma.aIUsage.create({
      data: {
        userId: getAIUser(),
        operation,
        model,
        inputTokens,
        outputTokens,
        cost: estimateCost(model, inputTokens, outputTokens),
      },
    });
  } catch (error) {
    // The call already succeeded; losing one usage row must not lose its result
    console.error("Failed to record AI usage:", error);
  }
}

// ============================================
// USAGE ANALYTICS
// ============================================

/** Usage per UTC day for the last `days` days, plus a breakdown by operation. */
export async function getUsageReport(options: { userId?: string; days?: number } = {}) {
  const days = options.days ?? 7;
  const since = startOfUtcDay(new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000));
  const rows = await prisma.aIUsage.findMany({
    where: { createdAt: { gte: since }, ...(options.userId && { userId: options.userId }) },
    select: { createdAt: true, operation: true, inputTokens: true, outputTokens: true, cost: true },
  });

  const daily = Array.from({ length: days }, (_, i) => ({
    date: new Date(since.getTime() + i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    calls: 0,
    tokens: 0,
    cost: 0,
  }));
  const byDate = new Map(daily.map((d) => [d.date, d]));
  const operations = new Map<string, { operation: string; calls: number; tokens: number; cost: number }>();

  for (const row of rows) {
    const tokens = row.inputTokens + row.outputTokens;
    const operation = operations.get(row.operation) ?? { operation: row.operation, calls: 0, tokens: 0, cost: 0 };
    operations.set(row.operation, operation);
    for (const bucket of [byDate.get(row.createdAt.toISOString().slice(0, 10)), operation]) {
      if (!bucket) continue;
      bucket.calls += 1;
      bucket.tokens += tokens;
      bucket.cost += row.cost;
    }
  }

  return { daily, byOperation: [...operations.values()].sort((a, b) => b.cost - a.cost) };
}

/** Today's spend per user, highest first (admin only). */
export async function getTodaysUsageByUser(limit = 20) {
  const groups = await prisma.aIUsage.groupBy({
    by: ["userId"],
    where: { createdAt: { gte: startOfUtcDay() } },
    _sum: { cost: true },
    _count: true,
    orderBy: { _sum: { cost: "desc" } },
    take: limit,
  });
  const ids = groups.flatMap((g) => (g.userId ? [g.userId] : []));
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } });
  const byId = new Map(users.map((u) => [u.id, u]));
  return groups.map((g) => ({
    userId: g.userId,
    name: (g.userId && byId.get(g.userId)?.name) || "System",
    cost: g._sum.cost ?? 0,
    calls: g._count,
  }));
}
