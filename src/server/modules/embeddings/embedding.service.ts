import { prisma } from "@/server/db/prisma";
import { cosineSimilarity, generateEmbeddings, weightedAverageVectors } from "@/server/modules/ai/ai.service";

/** Generate and store the embedding of a job. */
export async function refreshJobEmbedding(jobId: string): Promise<void> {
  const job = await prisma.job.findUnique({ where: { id: jobId }, include: { jobTag: true } });
  if (!job) return;

  const { vectors, modelVersion } = await generateEmbeddings([
    job.title,
    job.description,
    (job.jobTag?.skills ?? []).join(" ") || job.title,
  ]);
  const [titleVector, descriptionVector, skillsVector] = vectors;
  const data = {
    titleVector,
    descriptionVector,
    skillsVector,
    combinedVector: weightedAverageVectors([
      { vector: titleVector, weight: 0.3 },
      { vector: descriptionVector, weight: 0.2 },
      { vector: skillsVector, weight: 0.5 },
    ]),
    modelVersion,
    generatedAt: new Date(),
  };
  await prisma.jobEmbedding.upsert({ where: { jobId }, create: { jobId, ...data }, update: data });
}

/** Generate and store the embedding of a member profile. */
export async function refreshMemberEmbedding(memberId: string): Promise<void> {
  const member = await prisma.memberProfile.findUnique({ where: { id: memberId } });
  if (!member) return;

  const { vectors, modelVersion } = await generateEmbeddings([
    member.skills.join(" "),
    [...member.industries, ...member.domains].join(" "),
    [member.currentTitle, member.experienceLevel, ...member.pastCompanies].filter(Boolean).join(" "),
  ]);
  const [skillVector, industryVector, experienceVector] = vectors;
  const data = {
    skillVector,
    industryVector,
    experienceVector,
    combinedVector: weightedAverageVectors([
      { vector: skillVector, weight: 0.5 },
      { vector: industryVector, weight: 0.2 },
      { vector: experienceVector, weight: 0.3 },
    ]),
    modelVersion,
    generatedAt: new Date(),
  };
  await prisma.memberEmbedding.upsert({ where: { memberId }, create: { memberId, ...data }, update: data });
}

const MAX_CANDIDATES = 200;

/** Open jobs at the same company most similar to the given one, by embedding. */
export async function getSimilarJobs(jobId: string, limit = 6) {
  let source = await prisma.jobEmbedding.findUnique({ where: { jobId } });
  if (!source) {
    await refreshJobEmbedding(jobId);
    source = await prisma.jobEmbedding.findUnique({ where: { jobId } });
  }
  if (!source) return [];

  const { companyId } = await prisma.job.findUniqueOrThrow({ where: { id: jobId }, select: { companyId: true } });
  const others = await prisma.jobEmbedding.findMany({
    where: {
      jobId: { not: jobId },
      modelVersion: source.modelVersion,
      job: { companyId, isActive: true, OR: [{ closingDate: null }, { closingDate: { gte: new Date() } }] },
    },
    select: { jobId: true, combinedVector: true },
    orderBy: { generatedAt: "desc" },
    take: MAX_CANDIDATES,
  });

  const ranked = others
    .map((o) => ({ jobId: o.jobId, similarity: cosineSimilarity(source.combinedVector, o.combinedVector) }))
    .filter((o) => o.similarity > 0)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);

  const jobs = await prisma.job.findMany({
    where: { id: { in: ranked.map((r) => r.jobId) } },
    include: { jobTag: { select: { skills: true } } },
  });
  const byId = new Map(jobs.map((j) => [j.id, j]));
  return ranked.flatMap((r) => {
    const job = byId.get(r.jobId);
    return job ? [{ ...job, similarity: Math.round(r.similarity * 100) }] : [];
  });
}
