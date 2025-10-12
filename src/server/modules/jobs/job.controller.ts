/**
 * Job Controller
 * Handles HTTP logic for job-related endpoints
 */

import type { ExperienceLevel } from '@/types/enums';
import { NextResponse } from 'next/server';
import { AuthUser } from '@/server/auth/session';
import { companyFilter, requireJob } from '@/server/auth/company-scope';
import {
  validateBody,
  validateQuery,
  validationErrorResponse,
  CreateJobSchema,
  UpdateJobSchema,
  JobFiltersSchema,
} from '@/server/http/validation';
import {
  withErrorHandler,
  successResponse,
  createdResponse,
  NotFoundError,
  ForbiddenError,
  ValidationError,
} from '@/server/http/errors';
import {
  createJob,
  listJobs,
  getJobById,
  updateJob,
  deleteJob,
  type CreateJobInput,
  type UpdateJobInput,
} from './job.service';
import { getMatchScore, invalidateJobScores, resolveMemberId } from '@/server/modules/matching/matching.service';
import { refreshJobEmbedding } from '@/server/modules/embeddings/embedding.service';
import { prisma } from '@/server/db/prisma';
import { after } from 'next/server';

// ============================================
// List Jobs
// ============================================

export async function listJobsController(req: Request, user: AuthUser): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const validation = validateQuery(req, JobFiltersSchema);
    
    if (!validation.success) {
      return validationErrorResponse(validation.errors!);
    }

    const filters = validation.data!;
    const isMember = user.role === 'MEMBER';
    const result = await listJobs({
      ...companyFilter(user),
      location: filters.location,
      closingSoon: filters.closingSoon,
      createdBy: filters.createdBy === 'me' ? user.id : filters.createdBy,
      goodFit: filters.goodFit,
      savedOnly: filters.saved,
      openOnly: isMember,
      viewer: { userId: user.id, memberId: isMember ? await resolveMemberId(user.id) : null },
      search: filters.search,
      company: filters.company,
      isActive: isMember ? true : filters.isActive,
      isRemote: filters.isRemote,
      experienceLevel: filters.experienceLevel as ExperienceLevel | undefined,
      skills: filters.skills,
      domains: filters.domain ? [filters.domain] : undefined,
      minSalary: filters.minSalary,
      maxSalary: filters.maxSalary,
      closingBefore: filters.closingBefore ? new Date(filters.closingBefore) : undefined,
      closingAfter: filters.closingAfter ? new Date(filters.closingAfter) : undefined,
      limit: filters.limit,
      offset: filters.offset,
      orderBy: filters.orderBy,
      orderDir: filters.orderDir,
    });

    return successResponse(result);
  });
}

// ============================================
// Create Job
// ============================================

export async function createJobController(
  req: Request,
  user: AuthUser
): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const validation = await validateBody(req, CreateJobSchema);
    
    if (!validation.success) {
      return validationErrorResponse(validation.errors!);
    }

    const data = validation.data!;
    
    const companyId = user.role === 'ADMIN' ? data.companyId : user.companyId;
    if (!companyId) throw new ValidationError('Choose the company this job is for');

    const job = await createJob({
      title: data.title,
      companyId,
      targetCompanies: data.targetCompanies,
      description: data.description,
      location: data.location,
      isRemote: data.isRemote,
      salaryMin: data.salaryMin,
      salaryMax: data.salaryMax,
      salaryCurrency: data.salaryCurrency,
      experienceLevel: data.experienceLevel as ExperienceLevel | undefined,
      minExperience: data.minExperience,
      maxExperience: data.maxExperience,
      domain: data.domain,
      industry: data.industry,
      sourceUrl: data.sourceUrl,
      closingDate: data.closingDate ? new Date(data.closingDate) : undefined,
      createdById: user.id,
    } as CreateJobInput);

    after(() => refreshJobEmbedding(job.id).catch(console.error));

    return createdResponse({ job });
  });
}

// ============================================
// Get Job by ID
// ============================================

export async function getJobController(jobId: string, user: AuthUser): Promise<NextResponse> {
  return withErrorHandler(async () => {
    await requireJob(jobId, user);
    const job = await getJobById(jobId);
    
    if (!job) {
      throw new NotFoundError('Job', jobId);
    }

    const saved = await prisma.savedJob.findUnique({ where: { userId_jobId: { userId: user.id, jobId } } });

    const memberId = user.role === 'MEMBER' ? await resolveMemberId(user.id) : null;
    const score = memberId ? await getMatchScore(memberId, jobId) : null;
    const match = score && {
      score: score.overall, tier: score.tier, reasons: score.reasons, topInferences: score.topInferences,
    };

    return successResponse({ job: { ...job, isSaved: !!saved, match } });
  });
}

// ============================================
// Update Job
// ============================================

export async function updateJobController(
  req: Request,
  jobId: string,
  user: AuthUser
): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const validation = await validateBody(req, UpdateJobSchema);
    
    if (!validation.success) {
      return validationErrorResponse(validation.errors!);
    }

    // Check ownership or admin
    const existingJob = await requireJob(jobId, user);

    if (existingJob.createdById !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenError('You do not have permission to update this job');
    }

    const data = validation.data!;
    const textChanged = (data.description !== undefined && data.description.trim() !== existingJob.description)
      || (data.title !== undefined && data.title.trim() !== existingJob.title);
    const updatedJob = await updateJob(
      jobId,
      { ...data, reParseTags: data.reParseTags ?? textChanged, ...(data.closingDate && { closingDate: new Date(data.closingDate) }) } as UpdateJobInput,
      user.id
    );

    // Every scored field (skills, level, location, company...) can be edited
    await invalidateJobScores(jobId);
    if (data.description || data.title) {
      after(() => refreshJobEmbedding(jobId).catch(console.error));
    }

    return successResponse({ job: updatedJob });
  });
}

// ============================================
// Delete Job
// ============================================

export async function deleteJobController(
  jobId: string,
  user: AuthUser
): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const existingJob = await requireJob(jobId, user);

    if (existingJob.createdById !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenError('You do not have permission to delete this job');
    }

    await deleteJob(jobId, user.id);

    return successResponse({ message: 'Job deleted successfully' });
  });
}
