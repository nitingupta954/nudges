import type { ReferralStatus } from '@/generated/prisma/client';
import type { AuthUser } from '@/server/auth/session';
import { companyFilter } from '@/server/auth/company-scope';
import { prisma } from '@/server/db/prisma';

const POINTS: Partial<Record<ReferralStatus, number>> = {
  SHORTLISTED: 30, INTERVIEWING: 50, OFFERED: 75, HIRED: 200,
};
const SUBMITTED_POINTS = 10;

/** A referral earns more the further it got; withdrawn ones and drafts earn nothing. */
export function referralPoints(status: ReferralStatus): number {
  if (status === 'DRAFT' || status === 'WITHDRAWN') return 0;
  return POINTS[status] ?? SUBMITTED_POINTS;
}

export const LEVELS = [
  { name: 'Bronze', min: 0 },
  { name: 'Silver', min: 100 },
  { name: 'Gold', min: 500 },
  { name: 'Platinum', min: 1500 },
] as const;

export function getLevel(points: number) {
  const index = LEVELS.findLastIndex((level) => points >= level.min);
  const next = LEVELS[index + 1];
  return { name: LEVELS[index].name, next: next?.name ?? null, pointsToNext: next ? next.min - points : 0 };
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Consecutive weeks with a referral, up to this week (or last week, if this one has none yet). */
export function weeklyStreak(dates: Date[], now: Date = new Date()): number {
  const week = (date: Date) => Math.floor(date.getTime() / WEEK_MS);
  const weeks = new Set(dates.map(week));
  let current = weeks.has(week(now)) ? week(now) : week(now) - 1;
  let streak = 0;
  while (weeks.has(current)) {
    streak += 1;
    current -= 1;
  }
  return streak;
}

export async function getAchievements(userId: string) {
  const [referrals, profile] = await Promise.all([
    prisma.referral.findMany({
      where: { referrerId: userId, status: { not: 'DRAFT' } },
      select: { status: true, submittedAt: true, createdAt: true },
    }),
    prisma.memberProfile.findUnique({ where: { userId }, select: { profileCompleteness: true } }),
  ]);
  const points = referrals.reduce((sum, r) => sum + referralPoints(r.status), 0);
  const total = referrals.length;
  const hires = referrals.filter((r) => r.status === 'HIRED').length;
  const interviews = referrals.filter((r) => ['INTERVIEWING', 'OFFERED', 'HIRED'].includes(r.status)).length;
  const streak = weeklyStreak(referrals.map((r) => r.submittedAt ?? r.createdAt));
  const completeness = profile?.profileCompleteness ?? 0;

  const badge = (id: string, name: string, description: string, progress: number, target: number) => ({
    id, name, description, progress: Math.min(progress, target), target, earned: progress >= target,
  });
  return {
    points,
    level: getLevel(points),
    streak,
    badges: [
      badge('first-referral', 'First referral', 'Refer your first candidate', total, 1),
      badge('connector', 'Connector', 'Refer 5 candidates', total, 5),
      badge('super-connector', 'Super connector', 'Refer 25 candidates', total, 25),
      badge('talent-spotter', 'Talent spotter', 'Get 3 candidates to interview', interviews, 3),
      badge('first-hire', 'First hire', 'Have a referral hired', hires, 1),
      badge('dream-team', 'Dream team', 'Have 5 referrals hired', hires, 5),
      badge('on-a-roll', 'On a roll', 'Refer someone 4 weeks in a row', streak, 4),
      badge('all-set', 'All set', 'Complete your profile', completeness, 100),
    ],
  };
}

export type LeaderboardPeriod = 'week' | 'month' | 'all';

export async function getLeaderboard(period: LeaderboardPeriod, viewer: AuthUser, limit = 10) {
  const days = { week: 7, month: 30, all: null }[period];
  const referrals = await prisma.referral.findMany({
    where: {
      status: { notIn: ['DRAFT', 'WITHDRAWN'] },
      job: companyFilter(viewer),
      referrer: { isActive: true },
      ...(days && { submittedAt: { gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) } }),
    },
    select: { status: true, referrer: { select: { id: true, name: true } } },
  });

  const totals = new Map<string, { userId: string; name: string; points: number; referrals: number; hires: number }>();
  for (const { status, referrer } of referrals) {
    const row = totals.get(referrer.id) ?? { userId: referrer.id, name: referrer.name, points: 0, referrals: 0, hires: 0 };
    row.points += referralPoints(status);
    row.referrals += 1;
    if (status === 'HIRED') row.hires += 1;
    totals.set(referrer.id, row);
  }
  const ranked = [...totals.values()]
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    .map((row, index) => ({ ...row, rank: index + 1, isYou: row.userId === viewer.id }));
  return { period, leaders: ranked.slice(0, limit), you: ranked.find((row) => row.isYou) ?? null };
}
