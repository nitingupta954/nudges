import { prisma } from '@/server/db/prisma';
import { NotFoundError } from '@/server/http/errors';
import { getMatchScore } from '@/server/modules/matching/matching.service';
import { getOrCreateMemberProfile } from '@/server/modules/members/member.service';
import { assignVariant, buildNudgeContent, HEADLINE_EXPERIMENT, selectNudgeType } from './nudge-content';
import { createNudgeLog } from './nudge-log.service';
import { generateNudges, type NudgeResult } from './nudge.engine';

async function getJob(jobId: string) {
  const job = await prisma.job.findUnique({ where: { id: jobId }, include: { jobTag: true } });
  if (!job) throw new NotFoundError('Job', jobId);
  return job;
}

/** Suggest the kinds of people a member could refer for a job. */
export async function getReferralNudges(userId: string, jobId: string): Promise<NudgeResult> {
  const [job, profile] = await Promise.all([getJob(jobId), getOrCreateMemberProfile(userId)]);
  return generateNudges(job, profile);
}

/** Choose, record and return the nudge shown to a member for a job. */
export async function getPersonalizedNudge(userId: string, jobId: string) {
  const [job, member, templates] = await Promise.all([
    getJob(jobId),
    getOrCreateMemberProfile(userId),
    prisma.nudgeTemplate.findMany({ where: { isActive: true }, orderBy: { priority: 'desc' } }),
  ]);
  const match = await getMatchScore(member.id, jobId);
  const nudgeType = selectNudgeType(match);
  const variant = assignVariant(member.id);
  const { content, templateUsed } = buildNudgeContent(
    nudgeType,
    variant,
    { title: job.title, company: job.company, domain: job.domain, skills: job.jobTag?.skills ?? [], targetCompanies: job.jobTag?.targetCompanies },
    member,
    match,
    templates
  );

  const id = await createNudgeLog({
    memberId: member.id,
    jobId,
    nudgeType,
    nudgeContent: content,
    templateUsed,
    matchScore: match.overall,
    matchTier: match.tier,
    reasonsSummary: match.reasons.map((reason) => reason.explanation),
    variant,
    experimentId: HEADLINE_EXPERIMENT,
  });
  await prisma.event.create({
    data: { type: 'NUDGE_SHOWN', userId, jobId, metadata: { nudgeId: id, nudgeType, variant } },
  });

  return { id, type: nudgeType, variant, ...content, matchScore: match.overall, matchTier: match.tier };
}
