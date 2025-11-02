/**
 * Matching Controller
 * Handles HTTP logic for matching score endpoints
 */

import { NextResponse } from 'next/server';
import { AuthUser } from '@/server/auth/session';
import { companyFilter, requireJob } from '@/server/auth/company-scope';
import { prisma } from '@/server/db/prisma';
import {
  validateBody,
  validateQuery,
  validationErrorResponse,
  MatchScoreQuerySchema,
  BatchScoreSchema,
  TopMembersQuerySchema,
} from '@/server/http/validation';
import {
  withErrorHandler,
  successResponse,
  ForbiddenError,
  NotFoundError,
} from '@/server/http/errors';
import {
  getMatchScore,
  batchScoreMembers,
  getTopMembersForJob,
  resolveMemberId,
} from './matching.service';

// ============================================
// Get Match Score
// ============================================

export async function getMatchScoreController(
  req: Request,
  user: AuthUser
): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const validation = validateQuery(req, MatchScoreQuerySchema);
    
    if (!validation.success) {
      return validationErrorResponse(validation.errors!);
    }

    const { memberId: requested, jobId } = validation.data!;
    await requireJob(jobId, user);

    const ownId = await resolveMemberId(user.id);
    const memberId = requested ? await resolveMemberId(requested) : ownId;

    // Members can only view their own match scores
    if (requested && memberId !== ownId && user.role === 'MEMBER') {
      throw new ForbiddenError('You can only view your own match scores');
    }
    const inCompany = memberId && await prisma.memberProfile.count({ where: { id: memberId, user: companyFilter(user) } });
    if (!inCompany) {
      throw new NotFoundError('Member profile');
    }

    const matchScore = await getMatchScore(memberId, jobId);

    return successResponse({
      matchScore: {
        overall: matchScore.overall,
        tier: matchScore.tier,
        breakdown: matchScore.breakdown,
        reasons: matchScore.reasons,
        topInferences: matchScore.topInferences,
      },
    });
  });
}

// ============================================
// Batch Score Members
// ============================================

export async function batchScoreMembersController(
  req: Request,
  user: AuthUser
): Promise<NextResponse> {
  return withErrorHandler(async () => {
    // Only recruiters and admins can batch score
    if (user.role !== 'ADMIN' && user.role !== 'RECRUITER') {
      throw new ForbiddenError('Only recruiters can perform batch scoring');
    }

    const validation = await validateBody(req, BatchScoreSchema);
    
    if (!validation.success) {
      return validationErrorResponse(validation.errors!);
    }

    const { jobId, memberIds, options } = validation.data!;

    await requireJob(jobId, user);
    const colleagues = await prisma.memberProfile.findMany({ where: { id: { in: memberIds }, user: companyFilter(user) }, select: { id: true } });

    const result = await batchScoreMembers(jobId, colleagues.map(({ id }) => id), {
      includeReasons: options?.includeReasons ?? true,
      minScore: options?.minScore ?? 0,
    });

    return successResponse(result);
  });
}

// ============================================
// Get Top Members for Job
// ============================================

export async function getTopMembersController(
  req: Request,
  jobId: string,
  user: AuthUser
): Promise<NextResponse> {
  return withErrorHandler(async () => {
    // Only recruiters and admins can view top members
    if (user.role !== 'ADMIN' && user.role !== 'RECRUITER') {
      throw new ForbiddenError('Only recruiters can view top members');
    }

    const validation = validateQuery(req, TopMembersQuerySchema);
    
    if (!validation.success) {
      return validationErrorResponse(validation.errors!);
    }

    const { limit, minTier } = validation.data!;
    await requireJob(jobId, user);

    const topMembers = await getTopMembersForJob(jobId, limit, minTier);

    return successResponse({ topMembers });
  });
}
