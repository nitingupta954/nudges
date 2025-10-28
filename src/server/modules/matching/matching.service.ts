/**
 * Matching Service
 * Handles match score calculation between members and jobs
 */

import { prisma } from '@/server/db/prisma';
import type { Job, JobTag, MatchTier, MemberProfile, Prisma } from '@/generated/prisma/client';
import { NotFoundError } from '@/server/http/errors';

// ============================================
// Types
// ============================================

export interface MatchScoreBreakdown {
  skillOverlap: number;
  companyOverlap: number;
  industryOverlap: number;
  seniorityMatch: number;
  locationProximity: number;
  domainSimilarity: number;
}

export interface MatchReason {
  type: string;
  weight: number;
  score: number;
  explanation: string;
}

export interface MatchScoreResult {
  overall: number;
  tier: MatchTier;
  breakdown: MatchScoreBreakdown;
  reasons: MatchReason[];
  topInferences: string[];
}

export interface BatchScoreOptions {
  includeReasons?: boolean;
  minScore?: number;
}

export interface BatchScoreResult {
  memberId: string;
  score: number;
  tier: MatchTier;
  reasons?: MatchReason[];
}

// ============================================
// Score Weights
// ============================================

/** Industry and domain alignment share one factor: the better of the two counts. */
export const WEIGHTS = {
  skillOverlap: 0.40,
  companyOverlap: 0.20,
  industryOverlap: 0.15,
  seniorityMatch: 0.15,
  locationProximity: 0.10,
} as const;

/** Stored with each cached score. Bump it when scoring changes, so old scores are recalculated. */
export const SCORE_VERSION = 'v3';

// ============================================
// Semantic Skill Groups (for skill taxonomy matching)
// ============================================

const SKILL_GROUPS: Record<string, string[]> = {
  frontend: ['react', 'vue', 'angular', 'svelte', 'nextjs', 'nuxt', 'gatsby', 'javascript', 'typescript', 'html', 'css', 'sass', 'tailwind', 'webpack', 'vite'],
  backend: ['nodejs', 'express', 'fastify', 'python', 'django', 'flask', 'fastapi', 'golang', 'java', 'spring', 'ruby', 'rails', 'rust', 'php', 'laravel', 'dotnet', 'csharp'],
  database: ['postgresql', 'postgres', 'mysql', 'mongodb', 'redis', 'elasticsearch', 'cassandra', 'dynamodb', 'sqlite', 'oracle', 'sql', 'nosql', 'prisma', 'sequelize'],
  cloud: ['aws', 'gcp', 'azure', 'kubernetes', 'docker', 'terraform', 'ansible', 'cloudflare', 'vercel', 'netlify', 'heroku'],
  devops: ['ci/cd', 'jenkins', 'github actions', 'gitlab ci', 'circleci', 'argocd', 'prometheus', 'grafana', 'datadog', 'newrelic'],
  mobile: ['react native', 'flutter', 'swift', 'kotlin', 'ios', 'android', 'expo', 'xamarin'],
  ml: ['tensorflow', 'pytorch', 'scikit-learn', 'keras', 'pandas', 'numpy', 'opencv', 'nlp', 'machine learning', 'deep learning', 'ai'],
  data: ['spark', 'hadoop', 'airflow', 'kafka', 'snowflake', 'bigquery', 'databricks', 'dbt', 'etl', 'data engineering', 'data science'],
};

// Skill name aliases for normalization
const SKILL_ALIASES: Record<string, string> = {
  'js': 'javascript',
  'ts': 'typescript',
  'react.js': 'react',
  'node.js': 'nodejs',
  'node': 'nodejs',
  'postgres': 'postgresql',
  'mongo': 'mongodb',
  'k8s': 'kubernetes',
  'google cloud': 'gcp',
  'google cloud platform': 'gcp',
  'amazon web services': 'aws',
  'next.js': 'nextjs',
  'vue.js': 'vue',
  'express.js': 'express',
  'go': 'golang',
  'py': 'python',
  'rb': 'ruby',
  'c#': 'csharp',
  '.net': 'dotnet',
};

/**
 * Normalize a skill name using aliases
 */
function normalizeSkill(skill: string): string {
  const normalized = skill.toLowerCase().trim();
  return SKILL_ALIASES[normalized] || normalized;
}

/**
 * Check if two skills are semantically related (in the same skill group)
 */
function hasSemanticMatch(skill: string, memberSkills: string[]): boolean {
  const normalizedSkill = normalizeSkill(skill);
  const normalizedMemberSkills = memberSkills.map(s => normalizeSkill(s));
  
  for (const [, skills] of Object.entries(SKILL_GROUPS)) {
    if (skills.includes(normalizedSkill) && skills.some(s => normalizedMemberSkills.includes(s))) {
      return true;
    }
  }
  return false;
}

/**
 * Calculate skill overlap with semantic matching
 */
function calculateSkillOverlapWithSemantic(
  memberSkills: string[],
  jobSkills: string[]
): { score: number; matches: string[]; semanticMatches: string[] } {
  if (memberSkills.length === 0) return { score: 0, matches: [], semanticMatches: [] };
  if (jobSkills.length === 0) return { score: 50, matches: [], semanticMatches: [] };
  
  const normalizedMemberSkills = memberSkills.map(s => normalizeSkill(s));
  const normalizedJobSkills = jobSkills.map(s => normalizeSkill(s));
  
  // Direct matches
  const directMatches = normalizedJobSkills.filter(skill => normalizedMemberSkills.includes(skill));
  
  // Semantic matches (skills not directly matched but in same group)
  const unmatchedJobSkills = normalizedJobSkills.filter(skill => !directMatches.includes(skill));
  const semanticMatches = unmatchedJobSkills.filter(skill => hasSemanticMatch(skill, normalizedMemberSkills));
  
  // Calculate score: direct matches = 1.0, semantic matches = 0.7
  const matchScore = directMatches.length + (semanticMatches.length * 0.7);
  const maxPossible = jobSkills.length;
  
  // Raw score based on coverage
  let score = (matchScore / maxPossible) * 100;
  
  // Bonus for having extra relevant skills (up to 10%)
  const extraSkillBonus = Math.min(10, (memberSkills.length - directMatches.length) * 2);
  score = Math.min(100, score + extraSkillBonus);
  
  return { 
    score, 
    matches: directMatches,
    semanticMatches 
  };
}

// ============================================
// Helper Functions
// ============================================

/**
 * Calculate overlap between two string arrays
 */
function calculateOverlap(arr1: string[], arr2: string[]): { score: number; matches: string[] } {
  const set1 = new Set(arr1.map(s => s.toLowerCase()));
  const set2 = new Set(arr2.map(s => s.toLowerCase()));
  
  const matches = [...set1].filter(x => set2.has(x));
  
  if (arr2.length === 0) return { score: 0, matches: [] };
  
  // Score based on how many job requirements are met
  const score = (matches.length / arr2.length) * 100;
  return { score: Math.min(100, score), matches };
}

/**
 * Calculate seniority match score
 */
function calculateSeniorityMatch(
  memberLevel: string,
  memberYears: number,
  jobLevel: string,
  jobMinYears?: number,
  jobMaxYears?: number
): number {
  const levelOrder = ['INTERN', 'ENTRY', 'MID', 'SENIOR', 'STAFF', 'PRINCIPAL', 'EXECUTIVE'];
  
  const memberIdx = levelOrder.indexOf(memberLevel);
  const jobIdx = levelOrder.indexOf(jobLevel);
  
  if (memberIdx === -1 || jobIdx === -1) return 50;
  
  // Perfect match
  if (memberIdx === jobIdx) {
    // Check years experience if available
    if (jobMinYears && memberYears < jobMinYears) {
      return 70;
    }
    if (jobMaxYears && memberYears > jobMaxYears) {
      return 80; // Overqualified slightly penalized
    }
    return 100;
  }
  
  // One level off
  const diff = Math.abs(memberIdx - jobIdx);
  if (diff === 1) return 75;
  if (diff === 2) return 50;
  
  return Math.max(0, 100 - diff * 20);
}

/**
 * Determine match tier from score
 */
export function getTier(score: number): MatchTier {
  if (score >= 70) return 'HIGH';
  if (score >= 40) return 'MEDIUM';
  return 'LOW';
}

// ============================================
// Main Service Functions
// ============================================

type ScorableMember = Pick<
  MemberProfile,
  'skills' | 'pastCompanies' | 'domains' | 'industries' | 'experienceLevel' | 'yearsOfExperience' | 'location'
>;
type ScorableJob = Pick<
  Job,
  'domain' | 'industry' | 'experienceLevel' | 'minExperience' | 'maxExperience' | 'location' | 'isRemote'
> & { jobTag: Pick<JobTag, 'skills' | 'domains' | 'industry' | 'targetCompanies'> | null };

const isSpecific = (value: string | null | undefined): value is string => !!value && value.toLowerCase() !== 'general';

/**
 * Score one member against one job. Pure, so it can be tested without a database.
 */
export function scoreMatch(member: ScorableMember, job: ScorableJob): MatchScoreResult {
  const skillResult = calculateSkillOverlapWithSemantic(member.skills, job.jobTag?.skills ?? []);

  // Everyone who can see the job works at the company, so what counts is having worked
  // where the team likes to hire from. Without such a list the factor says nothing, and
  // the other factors share its weight.
  const targetCompanies = job.jobTag?.targetCompanies ?? [];
  // Names as the member wrote them, because they are shown
  const targetMatches = member.pastCompanies.filter((name) => calculateOverlap([name], targetCompanies).matches.length > 0);
  const companyScore = targetMatches.length > 0 ? 100 : 0;
  const scale = targetCompanies.length > 0 ? 1 : 1 / (1 - WEIGHTS.companyOverlap);
  const weights = Object.fromEntries(
    Object.entries(WEIGHTS).map(([key, weight]) => [key, key === 'companyOverlap' && scale > 1 ? 0 : weight * scale])
  ) as Record<keyof typeof WEIGHTS, number>;

  // One matching domain or industry is enough; a job tagged with several isn't harder to match
  const jobDomains = [job.domain, ...(job.jobTag?.domains ?? [])].filter(isSpecific);
  const jobIndustries = [job.industry, job.jobTag?.industry].filter(isSpecific);
  const domainMatches = calculateOverlap(member.domains, jobDomains).matches;
  const industryMatches = calculateOverlap(
    [...member.industries, ...member.domains],
    [...jobIndustries, ...jobDomains]
  ).matches;
  const domainScore = domainMatches.length > 0 ? 100 : 0;
  const industryScore = industryMatches.length > 0 ? 100 : 0;

  const seniorityScore = calculateSeniorityMatch(
    member.experienceLevel,
    member.yearsOfExperience,
    job.experienceLevel,
    job.minExperience ?? undefined,
    job.maxExperience ?? undefined
  );

  let locationScore = 50; // Unknown on either side
  if (member.location && job.location) {
    const [a, b] = [member.location.toLowerCase(), job.location.toLowerCase()];
    locationScore = a.includes(b) || b.includes(a) ? 100 : a.split(',')[0].trim() === b.split(',')[0].trim() ? 100 : 20;
  }
  if (job.isRemote) locationScore = Math.max(locationScore, 80);

  const breakdown: MatchScoreBreakdown = {
    skillOverlap: Math.round(skillResult.score),
    companyOverlap: companyScore,
    industryOverlap: industryScore,
    seniorityMatch: seniorityScore,
    locationProximity: locationScore,
    domainSimilarity: domainScore,
  };

  const overall = Math.round(
    (Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]).reduce((sum, key) => sum + breakdown[key] * weights[key], 0)
  );

  const reasons: MatchReason[] = [];
  const topInferences: string[] = [];

  if (companyScore > 0) {
    reasons.push({
      type: 'company_overlap',
      weight: weights.companyOverlap,
      score: companyScore,
      explanation: `You worked at ${targetMatches.join(', ')}, where this team hires from`,
    });
    topInferences.push(`You may know people from ${targetMatches[0]} who would fit`);
  }

  if (skillResult.matches.length > 0 || skillResult.semanticMatches.length > 0) {
    const parts: string[] = [];
    if (skillResult.matches.length > 0) parts.push(`Matching skills: ${skillResult.matches.slice(0, 5).join(', ')}`);
    if (skillResult.semanticMatches.length > 0) parts.push(`Related skills: ${skillResult.semanticMatches.slice(0, 3).join(', ')}`);
    reasons.push({
      type: 'skill_match',
      weight: weights.skillOverlap,
      score: breakdown.skillOverlap,
      explanation: parts.join('. '),
    });
    if (skillResult.matches.length > 0) topInferences.push(`Your ${skillResult.matches[0]} expertise is relevant`);
  }

  if (industryMatches.length > 0) {
    reasons.push({
      type: 'industry_match',
      weight: weights.industryOverlap,
      score: industryScore,
      explanation: `Industry experience in ${industryMatches.join(', ')}`,
    });
    topInferences.push(`Your ${industryMatches[0]} contacts may be interested`);
  }

  if (seniorityScore >= 75) {
    reasons.push({
      type: 'seniority_match',
      weight: weights.seniorityMatch,
      score: seniorityScore,
      explanation: `Your ${member.experienceLevel.toLowerCase()} level is close to this role`,
    });
  }

  if (locationScore === 100) {
    reasons.push({
      type: 'location_match',
      weight: weights.locationProximity,
      score: locationScore,
      explanation: `You are both in ${job.location}`,
    });
  }

  if (member.pastCompanies.length > 0 && companyScore === 0) {
    topInferences.push(`Think of colleagues from ${member.pastCompanies[0]} who might fit`);
  }

  return { overall, tier: getTier(overall), breakdown, reasons, topInferences };
}

/** Accepts a member profile ID or a user ID and returns the member profile ID. */
export async function resolveMemberId(memberOrUserId: string): Promise<string | null> {
  const profile = await prisma.memberProfile.findFirst({
    where: { OR: [{ id: memberOrUserId }, { userId: memberOrUserId }] },
    select: { id: true },
  });
  return profile?.id ?? null;
}

/**
 * Calculate match score between a member and a job
 */
export async function calculateMatchScore(memberId: string, jobId: string): Promise<MatchScoreResult> {
  const [member, job] = await Promise.all([
    prisma.memberProfile.findUnique({ where: { id: memberId } }),
    prisma.job.findUnique({ where: { id: jobId }, include: { jobTag: true } }),
  ]);
  if (!member) throw new NotFoundError('Member profile', memberId);
  if (!job) throw new NotFoundError('Job', jobId);
  return scoreMatch(member, job);
}

const SCORE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function toScoreRow(result: MatchScoreResult) {
  return {
    overallScore: result.overall,
    tier: result.tier,
    ...result.breakdown,
    reasons: result.reasons as unknown as Prisma.InputJsonValue,
    topInferences: result.topInferences,
    calculatedAt: new Date(),
    expiresAt: new Date(Date.now() + SCORE_TTL_MS),
    version: SCORE_VERSION,
  };
}

const freshScore = () => ({ version: SCORE_VERSION, expiresAt: { gt: new Date() } });

/**
 * Get or compute match score (with caching)
 */
export async function getMatchScore(memberId: string, jobId: string): Promise<MatchScoreResult> {
  const cached = await prisma.matchScore.findFirst({ where: { memberId, jobId, ...freshScore() } });
  if (cached) {
    return {
      overall: cached.overallScore,
      tier: cached.tier,
      breakdown: {
        skillOverlap: cached.skillOverlap,
        companyOverlap: cached.companyOverlap,
        industryOverlap: cached.industryOverlap,
        seniorityMatch: cached.seniorityMatch,
        locationProximity: cached.locationProximity,
        domainSimilarity: cached.domainSimilarity,
      },
      reasons: cached.reasons as unknown as MatchReason[],
      topInferences: cached.topInferences,
    };
  }

  const result = await calculateMatchScore(memberId, jobId);
  const row = toScoreRow(result);
  await prisma.matchScore.upsert({
    where: { memberId_jobId: { memberId, jobId } },
    create: { memberId, jobId, ...row },
    update: row,
  });
  return result;
}

/** Make sure every open member has a current score for this job. */
export async function scoreAllMembersForJob(jobId: string): Promise<number> {
  const job = await prisma.job.findUnique({ where: { id: jobId }, include: { jobTag: true } });
  if (!job) throw new NotFoundError('Job', jobId);

  const missing = await prisma.memberProfile.findMany({
    where: {
      isOpenToRefer: true,
      user: { isActive: true, role: 'MEMBER', companyId: job.companyId ?? '', approvedAt: { not: null } },
      matchScores: { none: { jobId, ...freshScore() } },
    },
  });
  if (missing.length === 0) return 0;

  const memberIds = missing.map((m) => m.id);
  await prisma.$transaction([
    prisma.matchScore.deleteMany({ where: { jobId, memberId: { in: memberIds } } }),
    prisma.matchScore.createMany({
      data: missing.map((member) => ({ memberId: member.id, jobId, ...toScoreRow(scoreMatch(member, job)) })),
      skipDuplicates: true,
    }),
  ]);
  return missing.length;
}

/** Make sure this member has a current score for every active job at their company. */
export async function scoreAllJobsForMember(memberId: string): Promise<number> {
  const member = await prisma.memberProfile.findUnique({ where: { id: memberId }, include: { user: { select: { companyId: true } } } });
  if (!member) return 0;

  const jobs = await prisma.job.findMany({
    where: { isActive: true, companyId: member.user.companyId ?? '', matchScores: { none: { memberId, ...freshScore() } } },
    include: { jobTag: true },
  });
  if (jobs.length === 0) return 0;

  const jobIds = jobs.map((j) => j.id);
  await prisma.$transaction([
    prisma.matchScore.deleteMany({ where: { memberId, jobId: { in: jobIds } } }),
    prisma.matchScore.createMany({
      data: jobs.map((job) => ({ memberId, jobId: job.id, ...toScoreRow(scoreMatch(member, job)) })),
      skipDuplicates: true,
    }),
  ]);
  return jobs.length;
}

/**
 * Batch score multiple members for a job
 */
export async function batchScoreMembers(
  jobId: string,
  memberIds: string[],
  options: BatchScoreOptions = {}
): Promise<{
  scores: BatchScoreResult[];
  filtered: number;
  total: number;
}> {
  const { includeReasons = true, minScore = 0 } = options;

  const results: BatchScoreResult[] = [];

  for (const memberId of memberIds) {
    try {
      const score = await getMatchScore(memberId, jobId);
      
      if (score.overall >= minScore) {
        results.push({
          memberId,
          score: score.overall,
          tier: score.tier,
          reasons: includeReasons ? score.reasons : undefined,
        });
      }
    } catch (error) {
      // Skip members that couldn't be scored
      console.error(`Failed to score member ${memberId}:`, error);
    }
  }

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);

  return {
    scores: results,
    filtered: memberIds.length - results.length,
    total: memberIds.length,
  };
}

/**
 * Get top members for a job
 */
export async function getTopMembersForJob(
  jobId: string,
  limit: number = 10,
  minTier: MatchTier = 'MEDIUM'
): Promise<Array<{
  memberId: string;
  name: string;
  score: number;
  tier: MatchTier;
  topReasons: string[];
}>> {
  await scoreAllMembersForJob(jobId);
  const { companyId } = await prisma.job.findUniqueOrThrow({ where: { id: jobId }, select: { companyId: true } });

  const tierOrder: MatchTier[] = ['HIGH', 'MEDIUM', 'LOW'];
  const minTierIdx = tierOrder.indexOf(minTier);
  const validTiers = tierOrder.slice(0, minTierIdx + 1);

  const scores = await prisma.matchScore.findMany({
    where: {
      jobId,
      tier: { in: validTiers },
      member: { isOpenToRefer: true, user: { isActive: true, role: 'MEMBER', companyId: companyId ?? '', approvedAt: { not: null } } },
    },
    orderBy: { overallScore: 'desc' },
    take: limit,
    include: {
      member: {
        include: {
          user: { select: { name: true } },
        },
      },
    },
  });

  return scores.map((s) => ({
    memberId: s.memberId,
    name: s.member.user.name,
    score: s.overallScore,
    tier: s.tier,
    topReasons: s.topInferences.slice(0, 3),
  }));
}

/**
 * Invalidate match scores for a member (when profile updates)
 */
export async function invalidateMemberScores(memberId: string): Promise<void> {
  await prisma.matchScore.deleteMany({
    where: { memberId },
  });
}

/**
 * Invalidate match scores for a job (when job updates)
 */
export async function invalidateJobScores(jobId: string): Promise<void> {
  await prisma.matchScore.deleteMany({
    where: { jobId },
  });
}
