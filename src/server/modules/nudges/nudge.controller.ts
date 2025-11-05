import { companyFilter, requireJob } from '@/server/auth/company-scope';
import type { AuthUser } from '@/server/auth/session';
import { ForbiddenError, ValidationError } from '@/server/http/errors';
import { parseBody } from '@/server/http/route';
import { NudgeInteractionSchema } from '@/server/http/validation';
import { HEADLINE_EXPERIMENT } from './nudge-content';
import { getExperimentResults, getNudgeStats, logInteractionByContext } from './nudge-log.service';
import { getPersonalizedNudge } from './nudge.service';

export async function getPersonalizedNudgeController(req: Request, user: AuthUser) {
  const jobId = new URL(req.url).searchParams.get('jobId');
  if (!jobId) throw new ValidationError('jobId query parameter is required');
  await requireJob(jobId, user);
  return { nudge: await getPersonalizedNudge(user.id, jobId) };
}

export async function logNudgeInteractionController(req: Request, user: AuthUser) {
  const { jobId, action, metadata, nudgeId } = await parseBody(req, NudgeInteractionSchema);
  const interactionId = await logInteractionByContext(user.id, jobId, action, metadata, nudgeId);
  return { logged: interactionId !== null, interactionId };
}

/** Members see their own numbers; recruiters see their company's, admins everyone's. */
export async function getNudgeStatsController(req: Request, user: AuthUser) {
  const { searchParams } = new URL(req.url);
  const jobId = searchParams.get('jobId') ?? undefined;
  const memberId = searchParams.get('memberId') ?? undefined;

  if (user.role === 'MEMBER') {
    if (memberId && memberId !== user.id) throw new ForbiddenError('You can only view your own nudge stats');
    return { stats: await getNudgeStats({ jobId, userId: user.id }) };
  }
  // The experiment runs across every company, so only administrators see its results
  const [stats, experiment] = await Promise.all([
    getNudgeStats({ jobId, userId: memberId, ...companyFilter(user) }),
    user.role === 'ADMIN' ? getExperimentResults(HEADLINE_EXPERIMENT) : null,
  ]);
  return { stats, ...(experiment && { experiment: { id: HEADLINE_EXPERIMENT, ...experiment } }) };
}
