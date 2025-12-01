import { prisma } from '@/server/db/prisma';
import { scoreAllMembersForJob } from '@/server/modules/matching/matching.service';

const HOUR_MS = 60 * 60 * 1000;
const REMINDER_WINDOW_MS = 48 * HOUR_MS;

/**
 * Remind members about jobs closing within 48 hours: those who saved the job or
 * match it well, and haven't referred anyone for it. Each member is reminded once
 * per job. Also closes jobs whose closing date has passed.
 */
export async function runJobClosingReminders(): Promise<number> {
  const now = new Date();
  const expired = await prisma.job.findMany({
    where: { isActive: true, closingDate: { lt: now } },
    select: { id: true, createdById: true },
  });
  if (expired.length > 0) {
    await prisma.$transaction([
      prisma.job.updateMany({ where: { id: { in: expired.map((job) => job.id) } }, data: { isActive: false } }),
      prisma.event.createMany({
        data: expired.map((job) => ({
          type: 'JOB_CLOSED' as const, userId: job.createdById, jobId: job.id, metadata: { reason: 'closing_date' },
        })),
      }),
    ]);
  }

  const jobs = await prisma.job.findMany({
    where: { isActive: true, companyId: { not: null }, closingDate: { gte: now, lte: new Date(now.getTime() + REMINDER_WINDOW_MS) } },
  });

  let sent = 0;
  for (const job of jobs) {
    await scoreAllMembersForJob(job.id);
    const users = await prisma.user.findMany({
      where: {
        role: 'MEMBER',
        isActive: true,
        companyId: job.companyId,
        approvedAt: { not: null },
        OR: [
          { savedJobs: { some: { jobId: job.id } } },
          { memberProfile: { isOpenToRefer: true, matchScores: { some: { jobId: job.id, tier: 'HIGH' } } } },
        ],
        referrals: { none: { jobId: job.id } },
        events: { none: { type: 'JOB_CLOSING_REMINDER', jobId: job.id } },
      },
      select: { id: true, memberProfile: { select: { preferences: true } } },
    });
    const wanted = users.filter((user) => {
      const preferences = user.memberProfile?.preferences as { jobAlerts?: boolean } | null;
      return preferences?.jobAlerts !== false;
    });
    if (wanted.length === 0) continue;

    const hours = Math.max(1, Math.round((job.closingDate!.getTime() - now.getTime()) / HOUR_MS));
    await prisma.$transaction([
      prisma.notification.createMany({
        data: wanted.map((user) => ({
          userId: user.id,
          type: 'JOB_CLOSING_SOON',
          title: 'Closing soon',
          message: `${job.title} at ${job.company} closes in ${hours} hour${hours === 1 ? '' : 's'}`,
          link: `/dashboard/member/jobs/${job.id}`,
        })),
      }),
      prisma.event.createMany({
        data: wanted.map((user) => ({ type: 'JOB_CLOSING_REMINDER' as const, userId: user.id, jobId: job.id })),
      }),
    ]);
    sent += wanted.length;
  }
  return sent;
}
