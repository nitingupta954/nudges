import { prisma } from "@/server/db/prisma";
import { ExperienceLevel } from "@/types/enums";
import { ParsedJobTags, parseJobDescriptionWithAI } from "./job.parser";
import { JobTag, Prisma } from "@/generated/prisma/client";
import { getListSummary } from "@/server/modules/ai/ai.service";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/http/errors";
import { SCORE_VERSION, scoreAllJobsForMember } from "@/server/modules/matching/matching.service";

// ============================================
// TYPES
// ============================================

export interface CreateJobInput {
  title: string;
  companyId: string;
  targetCompanies?: string[];
  description: string;
  location?: string;
  isRemote?: boolean;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  experienceLevel?: ExperienceLevel;
  minExperience?: number;
  maxExperience?: number;
  domain?: string;
  industry?: string;
  sourceUrl?: string;
  closingDate?: Date;
  createdById: string;
}

export interface UpdateJobInput {
  title?: string;
  targetCompanies?: string[];
  description?: string;
  location?: string;
  isRemote?: boolean;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  experienceLevel?: ExperienceLevel;
  minExperience?: number;
  maxExperience?: number;
  domain?: string;
  industry?: string;
  sourceUrl?: string;
  closingDate?: Date | null;
  isActive?: boolean;
  reParseTags?: boolean;
}

export interface JobFilters {
  search?: string;
  company?: string;
  /** Limit to one company. An empty string matches nothing. */
  companyId?: string;
  isActive?: boolean;
  isRemote?: boolean;
  experienceLevel?: ExperienceLevel;
  skills?: string[];
  domains?: string[];
  minSalary?: number;
  maxSalary?: number;
  closingBefore?: Date;
  closingAfter?: Date;
  limit?: number;
  offset?: number;
  orderBy?: "createdAt" | "closingDate" | "salaryMax" | "matchScore";
  orderDir?: "asc" | "desc";
  location?: string;
  closingSoon?: boolean;
  createdBy?: string;
  /** Hide jobs whose closing date has passed */
  openOnly?: boolean;
  /** The viewer: adds match score and saved state to each job */
  viewer?: { userId: string; memberId: string | null };
  goodFit?: boolean;
  savedOnly?: boolean;
}

/** Jobs closing within this many days count as "closing soon". */
export const CLOSING_SOON_DAYS = 7;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type JobWithTags = any; // Using any to avoid type conflicts with Prisma generated types

// ============================================
// VALIDATION
// ============================================

function validateCreateJobInput(input: CreateJobInput): string[] {
  const errors: string[] = [];

  if (!input.title || input.title.trim().length === 0) {
    errors.push("Job title is required");
  } else if (input.title.length > 200) {
    errors.push("Job title must be 200 characters or less");
  }

  if (!input.description || input.description.trim().length === 0) {
    errors.push("Job description is required");
  } else if (input.description.length < 50) {
    errors.push("Job description must be at least 50 characters");
  } else if (input.description.length > 50000) {
    errors.push("Job description must be 50,000 characters or less");
  }

  if (!input.createdById || input.createdById.trim().length === 0) {
    errors.push("Creator ID is required");
  }

  // Salary validation
  if (input.salaryMin !== undefined && input.salaryMin < 0) {
    errors.push("Minimum salary cannot be negative");
  }

  if (input.salaryMax !== undefined && input.salaryMax < 0) {
    errors.push("Maximum salary cannot be negative");
  }

  if (
    input.salaryMin !== undefined &&
    input.salaryMax !== undefined &&
    input.salaryMin > input.salaryMax
  ) {
    errors.push("Minimum salary cannot be greater than maximum salary");
  }

  // Closing date validation
  if (input.closingDate !== undefined) {
    const closingDate = new Date(input.closingDate);
    if (isNaN(closingDate.getTime())) {
      errors.push("Invalid closing date");
    } else if (closingDate < new Date()) {
      errors.push("Closing date cannot be in the past");
    }
  }

  // Location validation
  if (input.location && input.location.length > 200) {
    errors.push("Location must be 200 characters or less");
  }

  return errors;
}

function validateUpdateJobInput(input: UpdateJobInput): string[] {
  const errors: string[] = [];

  if (input.title !== undefined) {
    if (input.title.trim().length === 0) {
      errors.push("Job title cannot be empty");
    } else if (input.title.length > 200) {
      errors.push("Job title must be 200 characters or less");
    }
  }

  if (input.description !== undefined) {
    if (input.description.trim().length === 0) {
      errors.push("Job description cannot be empty");
    } else if (input.description.length < 50) {
      errors.push("Job description must be at least 50 characters");
    } else if (input.description.length > 50000) {
      errors.push("Job description must be 50,000 characters or less");
    }
  }

  // Salary validation
  if (input.salaryMin !== undefined && input.salaryMin < 0) {
    errors.push("Minimum salary cannot be negative");
  }

  if (input.salaryMax !== undefined && input.salaryMax < 0) {
    errors.push("Maximum salary cannot be negative");
  }

  // Closing date validation
  if (input.closingDate) {
    const closingDate = new Date(input.closingDate);
    if (isNaN(closingDate.getTime())) {
      errors.push("Invalid closing date");
    }
  }

  return errors;
}

function toTagData(tags: ParsedJobTags & { source?: string }) {
  const domains = [tags.domain, tags.industry].filter((d): d is string => !!d && d !== "general");
  return {
    skills: tags.skills,
    requiredSkills: tags.requiredSkills ?? [],
    preferredSkills: tags.preferredSkills ?? [],
    domains: domains.length > 0 ? [...new Set(domains)] : ["general"],
    industry: tags.industry ?? null,
    keywords: tags.keywords,
    seniorityTerms: tags.seniorityIndicators,
    techStack: tags.techStack,
    benefits: tags.benefits ?? [],
    softSkills: tags.softSkills,
    targetCompanies: tags.targetCompanies ?? [],
    parserVersion: "v2",
    parseSource: tags.source === "ai" ? ("AI" as const) : ("NLP" as const),
    aiEnhanced: tags.source === "ai",
    parsingConfidence: tags.confidence,
    isManuallyEdited: false,
  };
}

// ============================================
// CREATE JOB
// ============================================

export async function createJob(input: CreateJobInput): Promise<JobWithTags> {
  // Validate input
  const validationErrors = validateCreateJobInput(input);
  if (validationErrors.length > 0) {
    throw new ValidationError("Validation failed", validationErrors);
  }

  // Verify creator exists and is active
  const creator = await prisma.user.findUnique({
    where: { id: input.createdById },
    select: { id: true, isActive: true, role: true },
  });

  if (!creator) {
    throw new Error("Creator not found");
  }

  if (!creator.isActive) {
    throw new Error("Creator account is not active");
  }

  // Only ADMIN and RECRUITER can create jobs
  if (creator.role !== "ADMIN" && creator.role !== "RECRUITER") {
    throw new ForbiddenError("Only admins and recruiters can create jobs");
  }

  const company = await prisma.company.findUnique({ where: { id: input.companyId } });
  if (!company) throw new ValidationError("That company doesn't exist");

  // Parse job description to extract tags (using AI with static fallback)
  const parsedTags = await parseJobDescriptionWithAI(input.title, input.description);

  // Determine experience level (use provided or parsed)
  const experienceLevel = input.experienceLevel ?? parsedTags.experienceLevel;

  // Create job with tags in a transaction
  const job = await prisma.$transaction(async (tx) => {
    const newJob = await tx.job.create({
      data: {
        title: input.title.trim(),
        company: company.name,
        companyId: company.id,
        description: input.description.trim(),
        location: input.location?.trim() ?? null,
        isRemote: input.isRemote ?? false,
        salaryMin: input.salaryMin ?? null,
        salaryMax: input.salaryMax ?? null,
        salaryCurrency: input.salaryCurrency ?? "USD",
        experienceLevel,
        minExperience: input.minExperience ?? null,
        maxExperience: input.maxExperience ?? null,
        domain: input.domain?.trim().toLowerCase() || parsedTags.domain,
        industry: input.industry?.trim() || parsedTags.industry || null,
        sourceUrl: input.sourceUrl ?? null,
        closingDate: input.closingDate ?? null,
        createdById: input.createdById,
        isActive: true,
      },
    });

    // Create job tags
    await tx.jobTag.create({
      data: {
        jobId: newJob.id,
        ...toTagData(parsedTags),
        ...(input.targetCompanies && { targetCompanies: input.targetCompanies }),
        experienceLevel,
      },
    });

    await tx.event.create({ data: { type: "JOB_CREATED", userId: input.createdById, jobId: newJob.id } });

    return newJob;
  });

  // Return job with tags
  return getJobById(job.id) as Promise<JobWithTags>;
}

// ============================================
// GET JOB
// ============================================

export async function getJobById(jobId: string): Promise<JobWithTags | null> {
  if (!jobId || jobId.trim().length === 0) {
    throw new Error("Job ID is required");
  }

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      jobTag: true,
      createdBy: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      _count: {
        select: { referrals: true },
      },
    },
  });

  return job;
}

export async function getJobWithReferralCount(
  jobId: string
): Promise<(JobWithTags & { referralCount: number }) | null> {
  const job = await getJobById(jobId);
  if (!job) return null;

  const referralCount = await prisma.referral.count({
    where: { jobId },
  });

  return { ...job, referralCount };
}

// ============================================
// LIST JOBS
// ============================================

export async function listJobs(filters: JobFilters = {}): Promise<{
  jobs: JobWithTags[];
  total: number;
  pagination: { limit: number; offset: number; hasMore: boolean };
}> {
  const {
    search,
    company,
    companyId,
    isActive,
    isRemote,
    experienceLevel,
    skills,
    domains,
    minSalary,
    maxSalary,
    closingBefore,
    closingAfter,
    limit = 20,
    offset = 0,
    orderBy = "createdAt",
    orderDir = "desc",
    location,
    closingSoon,
    createdBy,
    openOnly,
    viewer,
    goodFit,
    savedOnly,
  } = filters;

  // Validate and sanitize pagination
  const safeLimit = Math.min(Math.max(1, limit), 100);
  const safeOffset = Math.max(0, offset);

  // Build where clause
  const where: Prisma.JobWhereInput = {};
  const and: Prisma.JobWhereInput[] = [];

  // Text search
  if (search && search.trim().length > 0) {
    where.OR = [
      { title: { contains: search.trim(), mode: "insensitive" } },
      { company: { contains: search.trim(), mode: "insensitive" } },
      { description: { contains: search.trim(), mode: "insensitive" } },
      { jobTag: { skills: { has: search.trim().toLowerCase() } } },
    ];
  }

  if (companyId !== undefined) where.companyId = companyId;

  // Company name filter
  if (company && company.trim().length > 0) {
    where.company = { contains: company.trim(), mode: "insensitive" };
  }

  // Active filter
  if (isActive !== undefined) {
    where.isActive = isActive;
  }

  // Remote filter
  if (isRemote !== undefined) {
    where.isRemote = isRemote;
  }

  // Experience level filter
  if (experienceLevel) {
    where.experienceLevel = experienceLevel;
  }

  // Salary filters
  if (minSalary !== undefined) {
    where.salaryMax = { gte: minSalary };
  }
  if (maxSalary !== undefined) {
    where.salaryMin = { lte: maxSalary };
  }

  // Closing date filters
  if (closingBefore) and.push({ closingDate: { lte: closingBefore } });
  if (closingAfter) and.push({ closingDate: { gte: closingAfter } });
  if (closingSoon) {
    and.push({ closingDate: { gte: new Date(), lte: new Date(Date.now() + CLOSING_SOON_DAYS * 24 * 60 * 60 * 1000) } });
  }
  if (openOnly) and.push({ OR: [{ closingDate: null }, { closingDate: { gte: new Date() } }] });

  if (location?.trim()) {
    const place = location.trim();
    and.push(
      place.toLowerCase() === "remote"
        ? { OR: [{ isRemote: true }, { location: { contains: "remote", mode: "insensitive" } }] }
        : { location: { contains: place, mode: "insensitive" } }
    );
  }
  if (createdBy) where.createdById = createdBy;

  if (skills && skills.length > 0) {
    and.push({ jobTag: { skills: { hasSome: skills.map((skill) => skill.trim().toLowerCase()) } } });
  }

  if (domains && domains.length > 0) {
    and.push({
      OR: domains.flatMap((domain) => [
        { domain: { equals: domain, mode: "insensitive" as const } },
        { industry: { equals: domain, mode: "insensitive" as const } },
        { jobTag: { domains: { has: domain.toLowerCase() } } },
      ]),
    });
  }

  if (savedOnly && viewer) and.push({ savedBy: { some: { userId: viewer.userId } } });

  const memberId = viewer?.memberId;
  if (memberId) await scoreAllJobsForMember(memberId);
  if (goodFit) {
    and.push(memberId ? { matchScores: { some: { memberId, tier: { in: ["HIGH", "MEDIUM"] } } } } : { id: { in: [] } });
  }
  if (and.length > 0) where.AND = and;

  const include = {
    jobTag: true,
    _count: { select: { referrals: { where: { status: { not: "DRAFT" as const } } } } },
  } satisfies Prisma.JobInclude;

  const findJobs = async () => {
    if (orderBy === "matchScore" && memberId) {
      const rows = await prisma.matchScore.findMany({
        where: { memberId, version: SCORE_VERSION, job: where },
        orderBy: [{ overallScore: orderDir }, { jobId: "asc" }],
        take: safeLimit,
        skip: safeOffset,
        select: { job: { include } },
      });
      return rows.map((row) => row.job);
    }
    const primary: Prisma.JobOrderByWithRelationInput =
      orderBy === "closingDate" || orderBy === "salaryMax"
        ? { [orderBy]: { sort: orderDir, nulls: "last" } }
        : { createdAt: orderDir };
    return prisma.job.findMany({ where, include, orderBy: [primary, { id: "asc" }], take: safeLimit, skip: safeOffset });
  };

  const [jobs, total] = await Promise.all([findJobs(), prisma.job.count({ where })]);
  const jobIds = jobs.map((job) => job.id);

  const [scores, saved] = await Promise.all([
    memberId ? prisma.matchScore.findMany({ where: { memberId, jobId: { in: jobIds } } }) : [],
    viewer ? prisma.savedJob.findMany({ where: { userId: viewer.userId, jobId: { in: jobIds } }, select: { jobId: true } }) : [],
  ]);
  const scoreByJob = new Map(scores.map((score) => [score.jobId, score]));
  const savedIds = new Set(saved.map((row) => row.jobId));

  const jobsWithSummaries = await Promise.all(
    jobs.map(async ({ _count, ...job }) => {
      const score = scoreByJob.get(job.id);
      return {
        ...job,
        referralCount: _count.referrals,
        aiSummary: await getListSummary(job.title, job.description),
        isSaved: savedIds.has(job.id),
        match: score
          ? { score: score.overallScore, tier: score.tier, reasons: score.reasons, topInferences: score.topInferences }
          : null,
      };
    })
  );

  return {
    jobs: jobsWithSummaries,
    total,
    pagination: {
      limit: safeLimit,
      offset: safeOffset,
      hasMore: safeOffset + jobs.length < total,
    },
  };
}

// ============================================
// UPDATE JOB
// ============================================

export async function updateJob(
  jobId: string,
  input: UpdateJobInput,
  updatedById?: string
): Promise<JobWithTags> {
  if (!jobId || jobId.trim().length === 0) {
    throw new Error("Job ID is required");
  }

  // Validate input
  const validationErrors = validateUpdateJobInput(input);
  if (validationErrors.length > 0) {
    throw new ValidationError("Validation failed", validationErrors);
  }

  // Get existing job
  const existingJob = await prisma.job.findUnique({
    where: { id: jobId },
    include: { jobTag: true },
  });

  if (!existingJob) {
    throw new NotFoundError("Job", jobId);
  }

  // Check authorization if updatedById provided
  if (updatedById) {
    const updater = await prisma.user.findUnique({
      where: { id: updatedById },
      select: { role: true },
    });

    if (!updater) {
      throw new Error("Updater not found");
    }

    // Only admin, the creator, or recruiters can update
    if (
      updater.role !== "ADMIN" &&
      existingJob.createdById !== updatedById &&
      updater.role !== "RECRUITER"
    ) {
      throw new ForbiddenError("Not authorized to update this job");
    }
  }

  const { reParseTags, targetCompanies, ...updateData } = input;

  // If description changed and reParseTags is true, re-parse using AI
  let updatedTags: (ParsedJobTags & { source?: string }) | null = null;
  if (reParseTags && (input.description || input.title)) {
    const newTitle = input.title ?? existingJob.title;
    const newDescription = input.description ?? existingJob.description;
    updatedTags = await parseJobDescriptionWithAI(newTitle, newDescription);
  }

  // Update in transaction
  const job = await prisma.$transaction(async (tx) => {
    const updated = await tx.job.update({
      where: { id: jobId },
      data: {
        ...(updateData.title && { title: updateData.title.trim() }),
        ...(updateData.description && {
          description: updateData.description.trim(),
        }),
        ...(updateData.location !== undefined && {
          location: updateData.location?.trim() ?? null,
        }),
        ...(updateData.isRemote !== undefined && {
          isRemote: updateData.isRemote,
        }),
        ...(updateData.salaryMin !== undefined && {
          salaryMin: updateData.salaryMin,
        }),
        ...(updateData.salaryMax !== undefined && {
          salaryMax: updateData.salaryMax,
        }),
        ...(updateData.salaryCurrency && { salaryCurrency: updateData.salaryCurrency }),
        ...(updateData.minExperience !== undefined && { minExperience: updateData.minExperience }),
        ...(updateData.maxExperience !== undefined && { maxExperience: updateData.maxExperience }),
        ...(updateData.domain && { domain: updateData.domain.trim().toLowerCase() }),
        ...(updateData.industry !== undefined && { industry: updateData.industry || null }),
        ...(updateData.sourceUrl !== undefined && { sourceUrl: updateData.sourceUrl }),
        ...(updateData.experienceLevel && {
          experienceLevel: updateData.experienceLevel,
        }),
        ...(updateData.closingDate !== undefined && {
          closingDate: updateData.closingDate,
        }),
        ...(updateData.isActive !== undefined && {
          isActive: updateData.isActive,
        }),
      },
    });

    if (existingJob.isActive && updateData.isActive === false) {
      await tx.event.create({ data: { type: "JOB_CLOSED", userId: updatedById ?? existingJob.createdById, jobId } });
    }

    // Update tags if needed
    if (updatedTags && existingJob.jobTag) {
      await tx.jobTag.update({
        where: { id: existingJob.jobTag.id },
        data: {
          ...toTagData(updatedTags),
          // Chosen by a person, so parsing again doesn't change them
          targetCompanies: existingJob.jobTag.targetCompanies,
          experienceLevel: updateData.experienceLevel ?? updatedTags.experienceLevel,
          parsedAt: new Date(),
        },
      });
    }
    if (targetCompanies) {
      await tx.jobTag.upsert({ where: { jobId }, create: { jobId, targetCompanies }, update: { targetCompanies } });
    }

    return updated;
  });

  return getJobById(job.id) as Promise<JobWithTags>;
}

// ============================================
// UPDATE JOB TAGS (Manual editing)
// ============================================

export async function updateJobTags(
  jobId: string,
  tags: Partial<{
    skills: string[];
    domains: string[];
    keywords: string[];
    seniorityTerms: string[];
    techStack: string[];
    benefits: string[];
  }>
): Promise<JobTag> {
  if (!jobId || jobId.trim().length === 0) {
    throw new Error("Job ID is required");
  }

  const existingTag = await prisma.jobTag.findUnique({
    where: { jobId },
  });

  if (!existingTag) {
    throw new Error("Job tags not found");
  }

  return prisma.jobTag.update({
    where: { jobId },
    data: {
      ...(tags.skills && { skills: tags.skills }),
      ...(tags.domains && { domains: tags.domains }),
      ...(tags.keywords && { keywords: tags.keywords }),
      ...(tags.seniorityTerms && { seniorityTerms: tags.seniorityTerms }),
      ...(tags.techStack && { techStack: tags.techStack }),
      ...(tags.benefits && { benefits: tags.benefits }),
      isManuallyEdited: true,
    },
  });
}

// ============================================
// DELETE/DEACTIVATE JOB
// ============================================

export async function deactivateJob(
  jobId: string,
  userId: string
): Promise<JobWithTags> {
  return updateJob(jobId, { isActive: false }, userId);
}

export async function deleteJob(jobId: string, userId: string): Promise<void> {
  if (!jobId || jobId.trim().length === 0) {
    throw new Error("Job ID is required");
  }

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { _count: { select: { referrals: true } } },
  });

  if (!job) {
    throw new NotFoundError("Job", jobId);
  }

  // Check authorization
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });

  if (!user) {
    throw new Error("User not found");
  }

  if (user.role !== "ADMIN" && job.createdById !== userId) {
    throw new ForbiddenError("Not authorized to delete this job");
  }

  // Prevent deletion if there are referrals
  if (job._count.referrals > 0) {
    throw new ConflictError(
      "Cannot delete job with existing referrals. Deactivate instead."
    );
  }

  // Analytics events outlive the job; tags, scores and nudge logs cascade
  await prisma.$transaction([
    prisma.event.updateMany({ where: { jobId }, data: { jobId: null } }),
    prisma.job.delete({ where: { id: jobId } }),
  ]);
}

// ============================================
// SPECIALIZED QUERIES
// ============================================

export async function getJobsClosingSoon(
  withinHours: number = 48
): Promise<JobWithTags[]> {
  const now = new Date();
  const deadline = new Date(now.getTime() + withinHours * 60 * 60 * 1000);

  return prisma.job.findMany({
    where: {
      isActive: true,
      closingDate: {
        gte: now,
        lte: deadline,
      },
    },
    include: { jobTag: true },
    orderBy: { closingDate: "asc" },
  });
}

export async function getActiveJobsByCompany(
  company: string
): Promise<JobWithTags[]> {
  if (!company || company.trim().length === 0) {
    throw new Error("Company name is required");
  }

  return prisma.job.findMany({
    where: {
      company: { contains: company.trim(), mode: "insensitive" },
      isActive: true,
    },
    include: { jobTag: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function getJobsBySkills(skills: string[]): Promise<JobWithTags[]> {
  if (!skills || skills.length === 0) {
    throw new Error("At least one skill is required");
  }

  return prisma.job.findMany({
    where: {
      isActive: true,
      jobTag: {
        skills: { hasSome: skills },
      },
    },
    include: { jobTag: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function getJobStats(): Promise<{
  totalJobs: number;
  activeJobs: number;
  jobsByExperience: Record<ExperienceLevel, number>;
  topCompanies: { company: string; count: number }[];
  topSkills: { skill: string; count: number }[];
}> {
  const [totalJobs, activeJobs, jobsByExpRaw, topCompaniesRaw, allTags] =
    await Promise.all([
      prisma.job.count(),
      prisma.job.count({ where: { isActive: true } }),
      prisma.job.groupBy({
        by: ["experienceLevel"],
        _count: { experienceLevel: true },
      }),
      prisma.job.groupBy({
        by: ["company"],
        where: { isActive: true },
        _count: { company: true },
        orderBy: { _count: { company: "desc" } },
        take: 10,
      }),
      prisma.jobTag.findMany({
        select: { skills: true },
      }),
    ]);

  // Transform experience level counts
  const jobsByExperience = jobsByExpRaw.reduce(
    (acc, item) => {
      acc[item.experienceLevel] = item._count.experienceLevel;
      return acc;
    },
    {} as Record<ExperienceLevel, number>
  );

  // Transform companies
  const topCompanies = topCompaniesRaw.map((item) => ({
    company: item.company,
    count: item._count.company,
  }));

  // Count skills across all jobs
  const skillCounts: Record<string, number> = {};
  for (const tag of allTags) {
    for (const skill of tag.skills) {
      skillCounts[skill] = (skillCounts[skill] || 0) + 1;
    }
  }

  const topSkills = Object.entries(skillCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([skill, count]) => ({ skill, count }));

  return {
    totalJobs,
    activeJobs,
    jobsByExperience,
    topCompanies,
    topSkills,
  };
}