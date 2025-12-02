import { prisma } from "@/server/db/prisma";
import { Prisma, EventType } from "@/generated/prisma/client";
import { NotFoundError } from "@/server/http/errors";

// ============================================
// TYPES
// ============================================

export interface CreateEventInput {
  type: EventType;
  userId: string;
  jobId?: string | null;
  referralId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface EventFilters {
  userId?: string;
  jobId?: string;
  referralId?: string;
  type?: EventType;
  types?: EventType[];
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export interface EventAggregation {
  type: EventType;
  count: number;
}

export interface JobEventStats {
  jobId: string;
  totalViews: number;
  uniqueViewers: number;
  nudgesShown: number;
  referralsStarted: number;
  referralsSubmitted: number;
  messagesCopied: number;
}

// ============================================
// EVENT SERVICE
// ============================================

export async function createEvent(input: CreateEventInput) {
  const userExists = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true },
  });

  if (!userExists) {
    throw new NotFoundError("User", input.userId);
  }

  if (input.jobId) {
    const jobExists = await prisma.job.findUnique({
      where: { id: input.jobId },
      select: { id: true },
    });

    if (!jobExists) {
      throw new NotFoundError("Job", input.jobId);
    }
  }

  if (input.referralId) {
    const referralExists = await prisma.referral.findUnique({
      where: { id: input.referralId },
      select: { id: true },
    });

    if (!referralExists) {
      throw new NotFoundError("Referral", input.referralId);
    }
  }

  const sanitizedMetadata = sanitizeMetadata(input.metadata ?? {});

  const event = await prisma.event.create({
    data: {
      type: input.type,
      userId: input.userId,
      jobId: input.jobId ?? null,
      referralId: input.referralId ?? null,
      metadata: sanitizedMetadata as Prisma.InputJsonValue,
    },
  });
  if (input.type === EventType.JOB_VIEWED && input.jobId) {
    await prisma.job.update({ where: { id: input.jobId }, data: { viewCount: { increment: 1 } } });
  }
  return event;
}

export async function getEvents(filters: EventFilters) {
  const where: Prisma.EventWhereInput = {};

  if (filters.userId) where.userId = filters.userId;
  if (filters.jobId) where.jobId = filters.jobId;
  if (filters.referralId) where.referralId = filters.referralId;
  if (filters.type) where.type = filters.type;
  if (filters.types?.length) where.type = { in: filters.types };

  if (filters.startDate || filters.endDate) {
    where.createdAt = {};
    if (filters.startDate) where.createdAt.gte = filters.startDate;
    if (filters.endDate) where.createdAt.lte = filters.endDate;
  }

  return prisma.event.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: filters.limit ?? 100,
    skip: filters.offset ?? 0,
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });
}

export async function getEventCountsByJob(jobId: string): Promise<JobEventStats> {
  if (!jobId) throw new Error("Job ID is required");

  const [
    totalViews,
    uniqueViewers,
    nudgesShown,
    referralsStarted,
    referralsSubmitted,
    messagesCopied,
  ] = await Promise.all([
    prisma.event.count({ where: { jobId, type: EventType.JOB_VIEWED } }),
    prisma.event.groupBy({
      by: ["userId"],
      where: { jobId, type: EventType.JOB_VIEWED },
    }),
    prisma.event.count({ where: { jobId, type: EventType.NUDGE_SHOWN } }),
    prisma.event.count({ where: { jobId, type: EventType.REFERRAL_STARTED } }),
    prisma.event.count({ where: { jobId, type: EventType.REFERRAL_SUBMITTED } }),
    prisma.event.count({ where: { jobId, type: EventType.MESSAGE_COPIED } }),
  ]);

  return {
    jobId,
    totalViews,
    uniqueViewers: uniqueViewers.length,
    nudgesShown,
    referralsStarted,
    referralsSubmitted,
    messagesCopied,
  };
}

export async function getEventAggregations(
  filters: Omit<EventFilters, "type" | "types" | "limit" | "offset">
): Promise<EventAggregation[]> {
  const where: Prisma.EventWhereInput = {};

  if (filters.userId) where.userId = filters.userId;
  if (filters.jobId) where.jobId = filters.jobId;

  if (filters.startDate || filters.endDate) {
    where.createdAt = {};
    if (filters.startDate) where.createdAt.gte = filters.startDate;
    if (filters.endDate) where.createdAt.lte = filters.endDate;
  }

  const aggregations = await prisma.event.groupBy({
    by: ["type"],
    where,
    _count: { type: true },
  });

  return aggregations.map((agg) => ({
    type: agg.type,
    count: agg._count.type,
  }));
}

// ============================================
// FUNNEL METRICS
// ============================================

export interface FunnelMetrics {
  jobViews: number;
  uniqueJobViewers: number;
  nudgesShown: number;
  nudgesClicked: number;
  referralsStarted: number;
  referralsSubmitted: number;
  hiresMade: number;
  // Conversion rates
  submitToHireRate: number;
  viewToNudgeRate: number;
  nudgeClickRate: number;
  clickToStartRate: number;
  startToSubmitRate: number;
  overallConversionRate: number;
  // Time-based metrics
  period: { startDate: Date; endDate: Date };
}

/** Which jobs to count. An empty companyId matches nothing. */
export interface FunnelScope { jobId?: string; companyId?: string }

export async function getFunnelMetrics(
  startDate: Date,
  endDate: Date,
  { jobId, companyId }: FunnelScope = {}
): Promise<FunnelMetrics> {
  const baseWhere = {
    createdAt: { gte: startDate, lte: endDate },
    ...(jobId && { jobId }),
    ...(companyId !== undefined && { job: { companyId } }),
  };

  const [
    jobViews,
    uniqueJobViewers,
    nudgesShown,
    nudgesClicked,
    referralsStarted,
    referralsSubmitted,
    hiresMade,
  ] = await Promise.all([
    prisma.event.count({ where: { ...baseWhere, type: EventType.JOB_VIEWED } }),
    prisma.event.groupBy({
      by: ["userId"],
      where: { ...baseWhere, type: EventType.JOB_VIEWED },
    }).then((r) => r.length),
    prisma.event.count({ where: { ...baseWhere, type: EventType.NUDGE_SHOWN } }),
    prisma.event.count({ where: { ...baseWhere, type: EventType.NUDGE_CLICKED } }),
    prisma.event.count({ where: { ...baseWhere, type: EventType.REFERRAL_STARTED } }),
    prisma.event.count({ where: { ...baseWhere, type: EventType.REFERRAL_SUBMITTED } }),
    prisma.referral.count({ where: { hiredAt: { gte: startDate, lte: endDate }, ...(jobId && { jobId }), ...(companyId !== undefined && { job: { companyId } }) } }),
  ]);

  return {
    jobViews,
    uniqueJobViewers,
    nudgesShown,
    nudgesClicked,
    referralsStarted,
    referralsSubmitted,
    hiresMade,
    // Conversion rates (as percentages)
    submitToHireRate: referralsSubmitted > 0 ? (hiresMade / referralsSubmitted) * 100 : 0,
    viewToNudgeRate: jobViews > 0 ? (nudgesShown / jobViews) * 100 : 0,
    nudgeClickRate: nudgesShown > 0 ? (nudgesClicked / nudgesShown) * 100 : 0,
    clickToStartRate: nudgesClicked > 0 ? (referralsStarted / nudgesClicked) * 100 : 0,
    startToSubmitRate: referralsStarted > 0 ? (referralsSubmitted / referralsStarted) * 100 : 0,
    overallConversionRate: jobViews > 0 ? (referralsSubmitted / jobViews) * 100 : 0,
    period: { startDate, endDate },
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Funnel for the last `days` days, the same period before it, and a daily series. */
export async function getFunnelReport(days: number, scope: FunnelScope = {}) {
  const end = new Date();
  const start = new Date(end.getTime() - days * DAY_MS);
  const [metrics, previous, series] = await Promise.all([
    getFunnelMetrics(start, end, scope),
    getFunnelMetrics(new Date(start.getTime() - days * DAY_MS), start, scope),
    getDailySeries(start, end, scope),
  ]);
  return { metrics, previous, series };
}

/** Views, nudges and referrals per UTC day. */
async function getDailySeries(start: Date, end: Date, { jobId, companyId }: FunnelScope) {
  const rows = await prisma.$queryRaw<{ day: string; type: string; count: number }[]>`
    SELECT to_char("createdAt", 'YYYY-MM-DD') AS day, "type"::text AS type, COUNT(*)::int AS count
    FROM "Event"
    WHERE "createdAt" >= ${start} AND "createdAt" <= ${end}
      AND "type" IN ('JOB_VIEWED', 'NUDGE_CLICKED', 'REFERRAL_SUBMITTED')
      ${jobId ? Prisma.sql`AND "jobId" = ${jobId}` : Prisma.empty}
      ${companyId !== undefined ? Prisma.sql`AND "jobId" IN (SELECT "id" FROM "Job" WHERE "companyId" = ${companyId})` : Prisma.empty}
    GROUP BY 1, 2`;

  const series = new Map<string, { date: string; views: number; nudgeClicks: number; referrals: number }>();
  for (let t = start.getTime(); t <= end.getTime(); t += DAY_MS) {
    const date = new Date(t).toISOString().slice(0, 10);
    series.set(date, { date, views: 0, nudgeClicks: 0, referrals: 0 });
  }
  const today = end.toISOString().slice(0, 10);
  if (!series.has(today)) series.set(today, { date: today, views: 0, nudgeClicks: 0, referrals: 0 });
  for (const row of rows) {
    const day = series.get(row.day);
    if (!day) continue;
    if (row.type === 'JOB_VIEWED') day.views = row.count;
    else if (row.type === 'NUDGE_CLICKED') day.nudgeClicks = row.count;
    else day.referrals = row.count;
  }
  return [...series.values()];
}

// ============================================
// CLEANUP
// ============================================

export async function deleteOldEvents(olderThanDays: number) {
  if (olderThanDays < 30) {
    throw new Error("Cannot delete events newer than 30 days");
  }

  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

  const result = await prisma.event.deleteMany({
    where: { createdAt: { lt: cutoffDate } },
  });

  return { deletedCount: result.count, cutoffDate };
}

// ============================================
// HELPERS
// ============================================

function sanitizeMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
  const sensitiveFields = ["password", "token", "secret", "apikey", "authorization", "cookie", "session"];
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(metadata)) {
    if (!sensitiveFields.some((f) => key.toLowerCase().includes(f))) {
      sanitized[key] =
        typeof value === "string" && value.length > 1000
          ? value.slice(0, 1000) + "...[truncated]"
          : value;
    }
  }

  return sanitized;
}
