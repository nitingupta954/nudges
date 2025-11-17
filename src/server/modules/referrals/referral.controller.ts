/**
 * Referral Controller
 * Handles HTTP logic for referral-related endpoints
 */

import { NextResponse } from 'next/server';
import { AuthUser } from '@/server/auth/session';
import {
  validateBody,
  validateQuery,
  validationErrorResponse,
  CreateReferralSchema,
  UpdateReferralSchema,
  ReferralFiltersSchema,
} from '@/server/http/validation';
import {
  withErrorHandler,
  successResponse,
  createdResponse,
  ForbiddenError,
} from '@/server/http/errors';
import {
  createReferral,
  deleteReferral,
  getReferralForUser,
  listReferrals,
  updateReferral,
} from './referrals.service';
import { logInteractionByContext } from '@/server/modules/nudges/nudge-log.service';

type ReferralRow = Awaited<ReturnType<typeof getReferralForUser>>;

/** Shape a referral for the client. Review notes are internal to the hiring team. */
function toResponse(ref: ReferralRow, user: AuthUser) {
  const isReviewer = user.role !== 'MEMBER' && ref.referrerId !== user.id;
  // Older rows hold a "data:...;name=..." marker instead of a real link
  const resumeUrl = ref.candidateResume?.startsWith('http') ? ref.candidateResume : null;
  return {
    id: ref.id,
    jobId: ref.jobId,
    jobTitle: ref.job.title,
    companyName: ref.job.company,
    candidateName: ref.candidateName,
    candidateEmail: ref.candidateEmail,
    candidatePhone: ref.candidatePhone,
    candidateLinkedIn: ref.candidateLinkedIn,
    resumeUrl,
    hasResume: !!ref.candidateResume || !!ref.parsedResumeData,
    relation: ref.relationType,
    relationType: ref.relationType,
    relationshipNote: ref.relationshipNote,
    howLongKnown: ref.howLongKnown,
    workedTogether: ref.workedTogether,
    workedTogetherAt: ref.workedTogetherAt,
    note: ref.referralNote,
    whyGoodFit: ref.whyGoodFit,
    fitScore: ref.fitScore,
    status: ref.status,
    statusHistory: ref.statusHistory,
    lastStatusChange: ref.lastStatusChange ?? ref.createdAt,
    submittedAt: ref.submittedAt,
    hiredAt: ref.hiredAt,
    rejectedAt: ref.rejectedAt,
    bonus: ref.bonusAmount
      ? { amount: ref.bonusAmount, currency: ref.bonusCurrency ?? 'USD', dueAt: ref.bonusDueAt, paidAt: ref.bonusPaidAt }
      : null,
    ...(isReviewer && { reviewNotes: ref.reviewNotes, rejectionReason: ref.rejectionReason }),
    referrerId: ref.referrerId,
    referrerName: ref.referrer.name || ref.referrer.email,
    activity: ref.activities.map((a) => ({ action: a.action, details: a.details, timestamp: a.timestamp })),
    createdAt: ref.createdAt,
    updatedAt: ref.updatedAt,
  };
}

export async function listReferralsController(req: Request, user: AuthUser): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const validation = validateQuery(req, ReferralFiltersSchema);
    if (!validation.success) return validationErrorResponse(validation.errors!);

    const { userId, ...filters } = validation.data!;
    const { referrals, total } = await listReferrals(user, { ...filters, referrerId: userId });
    return successResponse({ referrals: referrals.map((ref) => toResponse(ref, user)), total });
  });
}

export async function createReferralController(req: Request, user: AuthUser): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const validation = await validateBody(req, CreateReferralSchema);
    if (!validation.success) return validationErrorResponse(validation.errors!);

    const data = validation.data!;
    const referral = await createReferral(user, data);

    if (data.status === 'SUBMITTED' && user.role === 'MEMBER') {
      // Counts as a conversion of the nudge the member saw for this job
      await logInteractionByContext(user.id, data.jobId, 'REFERRED', { nudgeUsed: data.nudgeUsed }).catch(console.error);
    }
    return createdResponse({ referral: toResponse(referral, user) });
  });
}

export async function getReferralController(referralId: string, user: AuthUser): Promise<NextResponse> {
  return withErrorHandler(async () =>
    successResponse({ referral: toResponse(await getReferralForUser(referralId, user), user) })
  );
}

export async function updateReferralController(
  req: Request,
  referralId: string,
  user: AuthUser
): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const validation = await validateBody(req, UpdateReferralSchema);
    if (!validation.success) return validationErrorResponse(validation.errors!);

    const referral = await updateReferral(referralId, validation.data!, user);
    return successResponse({ referral: toResponse(referral, user) });
  });
}

export async function deleteReferralController(referralId: string, user: AuthUser): Promise<NextResponse> {
  return withErrorHandler(async () => {
    const referral = await getReferralForUser(referralId, user);
    if (referral.referrerId !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenError('You do not have permission to delete this referral');
    }
    if (referral.status !== 'DRAFT' && user.role !== 'ADMIN') {
      throw new ForbiddenError('A submitted referral stays on record. Withdraw it instead.');
    }
    await deleteReferral(referralId);
    return successResponse({ message: 'Referral deleted successfully' });
  });
}
