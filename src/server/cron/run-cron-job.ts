import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/server/db/prisma';

/** Vercel Cron sends "Authorization: Bearer $CRON_SECRET". */
export function isAuthorizedCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(req.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Wrap a scheduled job as a route handler: checks the secret and records the run in CronJobLog. */
export function cronRoute(jobName: string, job: () => Promise<number>) {
  return async (req: Request): Promise<NextResponse> => {
    if (!isAuthorizedCron(req)) return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });

    const log = await prisma.cronJobLog.create({ data: { jobName, status: 'started' } });
    const finish = (data: { status: string; recordsProcessed?: number; errorMessage?: string }) =>
      prisma.cronJobLog.update({
        where: { id: log.id },
        data: { ...data, completedAt: new Date(), duration: Date.now() - log.startedAt.getTime() },
      });
    try {
      const recordsProcessed = await job();
      await finish({ status: 'completed', recordsProcessed });
      return NextResponse.json({ job: jobName, recordsProcessed });
    } catch (error) {
      console.error(`Cron job ${jobName} failed:`, error);
      await finish({ status: 'failed', errorMessage: error instanceof Error ? error.message : String(error) });
      return NextResponse.json({ error: 'Cron job failed', code: 'CRON_FAILED' }, { status: 500 });
    }
  };
}
