/**
 * Nudge Log Service
 * Handles nudge tracking, logging, and interaction recording
 */

import { prisma } from '@/server/db/prisma';
import type { Prisma, NudgeType, MatchTier, InteractionAction } from '@/generated/prisma/client';

// ============================================
// Types
// ============================================

export interface NudgeContent {
  headline: string;
  body: string;
  cta: string;
  inferences: string[];
}

export interface CreateNudgeLogInput {
  memberId: string;
  jobId: string;
  nudgeType: NudgeType;
  nudgeContent: NudgeContent;
  templateUsed?: string;
  matchScore: number;
  matchTier: MatchTier;
  reasonsSummary: string[];
  variant?: string;
  experimentId?: string;
}

export interface NudgeStats {
  totalShown: number;
  clicked: number;
  dismissed: number;
  referred: number;
  clickRate: number;
  conversionRate: number;
}

// ============================================
// Service Functions
// ============================================

/**
 * Create a nudge log entry
 */
export async function createNudgeLog(input: CreateNudgeLogInput): Promise<string> {
  const nudgeLog = await prisma.nudgeLog.create({
    data: {
      memberId: input.memberId,
      jobId: input.jobId,
      nudgeType: input.nudgeType,
      nudgeContent: input.nudgeContent as unknown as Prisma.InputJsonValue,
      templateUsed: input.templateUsed,
      matchScore: input.matchScore,
      matchTier: input.matchTier,
      reasonsSummary: input.reasonsSummary,
      variant: input.variant,
      experimentId: input.experimentId,
      shownAt: new Date(),
    },
  });

  return nudgeLog.id;
}

/** Interactions that count as acting on a nudge. */
const CLICK_ACTIONS: InteractionAction[] = [
  'CLICKED', 'SHARE_WHATSAPP', 'SHARE_LINKEDIN', 'SHARE_EMAIL', 'COPY_MESSAGE',
];

/**
 * Record what a member did with a nudge. Without a nudge id it applies to the
 * latest nudge they saw for the job; returns null when they never saw one.
 */
export async function logInteractionByContext(
  userId: string,
  jobId: string,
  action: InteractionAction,
  metadata?: Record<string, unknown>,
  nudgeId?: string
): Promise<string | null> {
  const nudgeLog = await prisma.nudgeLog.findFirst({
    where: { jobId, member: { userId }, ...(nudgeId && { id: nudgeId }) },
    orderBy: { shownAt: 'desc' },
  });
  if (!nudgeLog) return null;

  const now = new Date();
  const clicked = CLICK_ACTIONS.includes(action);
  const interaction = await prisma.nudgeInteraction.create({
    data: { nudgeLogId: nudgeLog.id, action, metadata: metadata as Prisma.InputJsonValue },
  });
  if (clicked || action === 'DISMISSED') {
    await prisma.nudgeLog.update({
      where: { id: nudgeLog.id },
      data: clicked ? { clickedAt: nudgeLog.clickedAt ?? now } : { dismissedAt: nudgeLog.dismissedAt ?? now },
    });
    await prisma.event.create({
      data: {
        type: clicked ? 'NUDGE_CLICKED' : 'NUDGE_DISMISSED',
        userId,
        jobId,
        metadata: { nudgeId: nudgeLog.id, action, variant: nudgeLog.variant },
      },
    });
  }
  return interaction.id;
}

/** Nudge performance, optionally limited to one job or one member (by user id). */
export async function getNudgeStats(filter: { jobId?: string; userId?: string; companyId?: string }): Promise<NudgeStats> {
  const where: Prisma.NudgeLogWhereInput = {
    jobId: filter.jobId,
    ...(filter.companyId !== undefined && { job: { companyId: filter.companyId } }),
    ...(filter.userId && { member: { userId: filter.userId } }),
  };
  const [totalShown, clicked, dismissed, referred] = await Promise.all([
    prisma.nudgeLog.count({ where }),
    prisma.nudgeLog.count({ where: { ...where, clickedAt: { not: null } } }),
    prisma.nudgeLog.count({ where: { ...where, dismissedAt: { not: null } } }),
    prisma.nudgeLog.count({ where: { ...where, interactions: { some: { action: 'REFERRED' } } } }),
  ]);
  return {
    totalShown,
    clicked,
    dismissed,
    referred,
    clickRate: totalShown > 0 ? clicked / totalShown : 0,
    conversionRate: totalShown > 0 ? referred / totalShown : 0,
  };
}

/**
 * Get A/B test results for an experiment
 */
export async function getExperimentResults(experimentId: string): Promise<{
  variants: Array<{
    variant: string;
    shown: number;
    clicked: number;
    converted: number;
    clickRate: number;
    conversionRate: number;
  }>;
}> {
  const nudgeLogs = await prisma.nudgeLog.findMany({
    where: { experimentId },
    include: {
      interactions: {
        where: { action: 'REFERRED' },
      },
    },
  });

  // Group by variant
  const variantStats = new Map<string, {
    shown: number;
    clicked: number;
    converted: number;
  }>();

  for (const log of nudgeLogs) {
    const variant = log.variant || 'control';
    
    if (!variantStats.has(variant)) {
      variantStats.set(variant, { shown: 0, clicked: 0, converted: 0 });
    }

    const stats = variantStats.get(variant)!;
    stats.shown++;
    
    if (log.clickedAt) {
      stats.clicked++;
    }
    
    if (log.interactions.length > 0) {
      stats.converted++;
    }
  }

  return {
    variants: Array.from(variantStats.entries()).map(([variant, stats]) => ({
      variant,
      shown: stats.shown,
      clicked: stats.clicked,
      converted: stats.converted,
      clickRate: stats.shown > 0 ? stats.clicked / stats.shown : 0,
      conversionRate: stats.shown > 0 ? stats.converted / stats.shown : 0,
    })),
  };
}
