import { prisma } from '@/server/db/prisma';
import { refreshJobEmbedding, refreshMemberEmbedding } from '@/server/modules/embeddings/embedding.service';
import { scoreAllJobsForMember } from '@/server/modules/matching/matching.service';
import { calculateCompleteness } from '@/server/modules/members/member.service';

/** Per run, so a nightly job finishes within a serverless time limit. */
const BATCH_SIZE = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Recompute completeness, embeddings and match scores for the members refreshed
 * longest ago, and create missing job embeddings. Safe to re-run.
 */
export async function refreshMemberProfiles(): Promise<number> {
  const profiles = await prisma.memberProfile.findMany({
    where: {
      user: { isActive: true },
      OR: [{ lastRefreshedAt: null }, { lastRefreshedAt: { lt: new Date(Date.now() - DAY_MS) } }],
    },
    include: { embedding: { select: { generatedAt: true } } },
    orderBy: { lastRefreshedAt: { sort: 'asc', nulls: 'first' } },
    take: BATCH_SIZE,
  });

  for (const profile of profiles) {
    // Embeddings cost money, so only regenerate the ones older than the profile
    if (!profile.embedding || profile.embedding.generatedAt < profile.updatedAt) await refreshMemberEmbedding(profile.id);
    await scoreAllJobsForMember(profile.id);
    await prisma.memberProfile.update({
      where: { id: profile.id },
      data: {
        profileCompleteness: calculateCompleteness(profile),
        lastRefreshedAt: new Date(),
        // Set explicitly: a refresh isn't an edit, and must not make the embedding look stale
        updatedAt: profile.updatedAt,
      },
    });
  }

  const jobs = await prisma.job.findMany({
    where: { isActive: true, jobEmbedding: null },
    select: { id: true },
    take: BATCH_SIZE,
  });
  for (const job of jobs) await refreshJobEmbedding(job.id);

  return profiles.length + jobs.length;
}
