import { Prisma, ReferralStatus, RelationType } from "@/generated/prisma/client";
import type { AuthUser } from "@/server/auth/session";
import { companyFilter, requireJob } from "@/server/auth/company-scope";
import { prisma } from "@/server/db/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/server/http/errors";
import { emailDomain } from "@/server/modules/companies/membership.service";
import { notify } from "@/server/modules/notifications/notification.service";

export interface CreateReferralInput {
  jobId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone?: string;
  candidateLinkedIn?: string;
  candidateResume?: string;
  relationType: RelationType;
  relationshipNote?: string;
  howLongKnown?: string;
  workedTogether?: boolean;
  workedTogetherAt?: string;
  referralNote?: string;
  whyGoodFit?: string;
  nudgeUsed?: string;
  status?: "DRAFT" | "SUBMITTED";
}

interface HistoryEntry {
  status: string;
  timestamp: string;
  note?: string;
}

const STATUS_LABELS: Record<ReferralStatus, string> = {
  DRAFT: "Draft saved",
  PENDING: "Awaiting initial review",
  SUBMITTED: "Referral submitted",
  VIEWED: "Viewed by recruiter",
  UNDER_REVIEW: "Under review",
  SHORTLISTED: "Shortlisted",
  INTERVIEWING: "Interviewing",
  OFFERED: "Offer extended",
  HIRED: "Hired",
  REJECTED: "Not selected",
  WITHDRAWN: "Withdrawn",
};

export const FINAL_STATUSES: ReferralStatus[] = ["HIRED", "REJECTED", "WITHDRAWN"];

/**
 * Decide whether an actor may move a referral to a new status.
 * Returns the reason when not allowed, otherwise null.
 */
export function checkTransition(
  from: ReferralStatus,
  to: ReferralStatus,
  actor: { isReferrer: boolean; isReviewer: boolean }
): string | null {
  if (from === to) return null;
  if (to === "DRAFT") return "A referral can't go back to draft";
  if (from === "DRAFT") {
    if (!actor.isReferrer) return "Only the referrer can submit a draft";
    return to === "SUBMITTED" ? null : "A draft can only be submitted";
  }
  if (to === "WITHDRAWN") {
    if (FINAL_STATUSES.includes(from)) return `This referral is already ${from.toLowerCase()}`;
    return null;
  }
  if (!actor.isReviewer) return "You can only withdraw your referral";
  if (from === "WITHDRAWN") return "This referral was withdrawn";
  return null;
}

const referralInclude = {
  job: { select: { id: true, title: true, company: true, companyId: true, createdById: true } },
  referrer: { select: { id: true, name: true, email: true, isActive: true, companyId: true } },
  activities: { orderBy: { timestamp: "asc" as const } },
} satisfies Prisma.ReferralInclude;

/** Effects of a referral reaching the recruiter: event, job counter and notification. */
async function onSubmitted(referral: { id: string; jobId: string; referrerId: string; candidateName: string }) {
  const [job] = await Promise.all([
    prisma.job.update({ where: { id: referral.jobId }, data: { referralCount: { increment: 1 } } }),
    prisma.event.create({
      data: { type: "REFERRAL_SUBMITTED", userId: referral.referrerId, jobId: referral.jobId, referralId: referral.id },
    }),
  ]);
  if (job.createdById !== referral.referrerId) {
    await notify({
      userId: job.createdById,
      type: "REFERRAL_RECEIVED",
      title: "New referral",
      message: `${referral.candidateName} was referred for ${job.title}`,
      link: `/dashboard/recruiter/jobs/${job.id}`,
    });
  }
}

/**
 * The rules most referral programmes share: the job is open and at your own company, the
 * candidate isn't you or a colleague, and the first person to refer someone gets the credit.
 */
async function checkEligible(user: AuthUser, jobId: string, candidateEmail: string) {
  if (user.role !== "MEMBER") throw new ForbiddenError("Recruiters and administrators can't make referrals");
  const job = await requireJob(jobId, user);
  if (!job.isActive || (job.closingDate && job.closingDate < new Date())) {
    throw new ValidationError("This job is no longer accepting referrals");
  }
  if (candidateEmail === user.email.toLowerCase()) throw new ValidationError("You can't refer yourself");

  const [colleague, domain, earlier] = await Promise.all([
    prisma.user.findFirst({
      where: { email: { equals: candidateEmail, mode: "insensitive" }, companyId: job.companyId, approvedAt: { not: null }, isActive: true },
      select: { id: true },
    }),
    prisma.companyDomain.findFirst({ where: { domain: emailDomain(candidateEmail), companyId: job.companyId ?? "" } }),
    prisma.referral.findFirst({
      where: { jobId, candidateEmail, referrerId: { not: user.id }, status: { notIn: ["DRAFT", "WITHDRAWN"] } },
      select: { id: true },
    }),
  ]);
  if (colleague || domain) throw new ValidationError(`This person already works at ${job.company}`);
  if (earlier) throw new ConflictError(ALREADY_REFERRED);
}

const ALREADY_REFERRED = "A colleague has already referred this person for this job. The first referral counts.";

/** Two people can submit at the same moment; the database lets only the first one through. */
async function firstOneWins<T>(write: Promise<T>): Promise<T> {
  return write.catch((error: unknown) => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new ConflictError(ALREADY_REFERRED);
    throw error;
  });
}

/**
 * Create a referral, or save it as a draft. Submitting again for the same
 * candidate completes the referrer's own draft; anything else is a duplicate.
 */
export async function createReferral(user: AuthUser, input: CreateReferralInput) {
  const { status = "SUBMITTED", ...fields } = input;
  const candidateEmail = fields.candidateEmail.trim().toLowerCase();

  const userId = user.id;
  await checkEligible(user, input.jobId, candidateEmail);

  const existing = await prisma.referral.findUnique({
    where: { jobId_candidateEmail_referrerId: { jobId: input.jobId, candidateEmail, referrerId: userId } },
  });
  if (existing && existing.status !== "DRAFT") {
    throw new ConflictError("You have already referred this person for this job");
  }

  const now = new Date();
  const data = {
    ...fields,
    candidateEmail,
    status,
    lastStatusChange: now,
    submittedAt: status === "SUBMITTED" ? now : null,
    statusHistory: [
      ...((existing?.statusHistory as unknown as HistoryEntry[] | undefined) ?? []),
      { status, timestamp: now.toISOString(), note: STATUS_LABELS[status] },
    ] as unknown as Prisma.InputJsonValue,
    activities: { create: { action: STATUS_LABELS[status], performedBy: userId } },
  };

  const referral = await firstOneWins(existing
    ? prisma.referral.update({ where: { id: existing.id }, data, include: referralInclude })
    : prisma.referral.create({ data: { ...data, referrerId: userId }, include: referralInclude }));

  if (status === "SUBMITTED") await onSubmitted(referral);
  return referral;
}

/**
 * Members see the referrals they made. Recruiters see every submitted
 * referral at their company, admins all of them; drafts stay private to their author.
 */
export async function listReferrals(
  viewer: AuthUser,
  options: {
    status?: ReferralStatus;
    jobId?: string;
    referrerId?: string;
    /** Only referrals for jobs the viewer posted */
    myJobs?: boolean;
    limit?: number;
    offset?: number;
  } = {}
) {
  const isReviewer = viewer.role === "RECRUITER" || viewer.role === "ADMIN";
  const where: Prisma.ReferralWhereInput = { jobId: options.jobId };

  if (isReviewer) {
    where.AND = [{ status: { not: "DRAFT" } }, ...(options.status ? [{ status: options.status }] : [])];
    where.referrerId = options.referrerId;
    where.job = { ...companyFilter(viewer), ...(options.myJobs && { createdById: viewer.id }) };
  } else {
    where.referrerId = viewer.id;
    where.status = options.status;
  }

  const [referrals, total] = await Promise.all([
    prisma.referral.findMany({
      where,
      take: options.limit ?? 50,
      skip: options.offset ?? 0,
      orderBy: { createdAt: "desc" },
      include: referralInclude,
    }),
    prisma.referral.count({ where }),
  ]);
  return { referrals, total };
}

export async function getReferralById(referralId: string) {
  return prisma.referral.findUnique({ where: { id: referralId }, include: referralInclude });
}

/** Load a referral the user is allowed to see, or throw. */
export async function getReferralForUser(referralId: string, user: AuthUser) {
  const referral = await getReferralById(referralId);
  const isReferrer = referral?.referrerId === user.id;
  // Someone else's draft is treated as if it did not exist
  if (!referral || (referral.status === "DRAFT" && !isReferrer)) throw new NotFoundError("Referral", referralId);
  // Another company's referral, too
  if (!isReferrer && user.role !== "ADMIN" && referral.job.companyId !== user.companyId) throw new NotFoundError("Referral", referralId);
  if (!isReferrer && user.role === "MEMBER") {
    throw new ForbiddenError("You do not have permission to view this referral");
  }
  return referral;
}

/**
 * Update status and/or review notes, keeping the audit log, outcome dates,
 * analytics events and the referrer's notifications in step.
 */
export async function updateReferral(
  referralId: string,
  changes: { status?: ReferralStatus; reviewNotes?: string; rejectionReason?: string; bonus?: "PAID" | "CANCELLED" },
  user: AuthUser
) {
  const referral = await getReferralForUser(referralId, user);
  const isReferrer = referral.referrerId === user.id;
  // Someone who referred a person and later became a recruiter doesn't review their own referral
  const isReviewer = user.role !== "MEMBER" && !isReferrer;

  if (!isReviewer && changes.bonus) throw new ForbiddenError("Only the hiring team can settle a bonus");
  if (!isReviewer && (changes.reviewNotes !== undefined || changes.rejectionReason !== undefined)) {
    throw new ForbiddenError("Only recruiters can add review notes");
  }

  const status = changes.status && changes.status !== referral.status ? changes.status : undefined;
  if (status) {
    const problem = checkTransition(referral.status, status, { isReferrer, isReviewer });
    if (problem) throw new ForbiddenError(problem);
    if (status === "SUBMITTED" && isReferrer) await checkEligible(user, referral.jobId, referral.candidateEmail);
    if (referral.status === "HIRED" && referral.bonusPaidAt) throw new ConflictError("The bonus for this hire has already been paid");
  }

  const now = new Date();
  const data: Prisma.ReferralUncheckedUpdateInput = {
    reviewNotes: changes.reviewNotes,
    ...(isReviewer && { reviewedBy: user.id }),
    ...(changes.bonus && !status && settleBonus(referral, changes.bonus, now)),
  };
  if (status) {
    Object.assign(data, {
      status,
      lastStatusChange: now,
      ...(status === "SUBMITTED" && { submittedAt: referral.submittedAt ?? now }),
      hiredAt: status === "HIRED" ? now : null,
      ...(await bonusFor(status, referral.job.companyId, now)),
      rejectedAt: status === "REJECTED" ? now : null,
      rejectionReason: status === "REJECTED" ? (changes.rejectionReason ?? null) : null,
      statusHistory: [
        ...((referral.statusHistory as unknown as HistoryEntry[]) ?? []),
        { status, timestamp: now.toISOString(), note: STATUS_LABELS[status] },
      ],
      activities: { create: { action: STATUS_LABELS[status], performedBy: user.id } },
    });
  }

  const updated = await firstOneWins(prisma.referral.update({ where: { id: referralId }, data, include: referralInclude }));

  if (changes.bonus && !status) {
    await logReferralActivity(referralId, changes.bonus === "PAID" ? "Bonus paid" : "Bonus cancelled", user.id);
    if (changes.bonus === "PAID") {
      await notify({
        userId: referral.referrerId,
        type: "BONUS_PAID",
        title: "Your referral bonus was paid",
        message: `For ${referral.candidateName}, ${referral.job.title}`,
        link: "/dashboard/member/referrals",
      });
    }
  }

  if (status === "SUBMITTED" && referral.status === "DRAFT") {
    await onSubmitted(referral);
  } else if (status) {
    await prisma.event.create({
      data: {
        type: status === "WITHDRAWN" ? "REFERRAL_WITHDRAWN" : "REFERRAL_STATUS_CHANGED",
        userId: user.id,
        jobId: referral.jobId,
        referralId,
        metadata: { from: referral.status, to: status },
      },
    });
    if (!isReferrer) {
      await notify({
        userId: referral.referrerId,
        type: "REFERRAL_STATUS_UPDATED",
        title: `${referral.candidateName}: ${STATUS_LABELS[status]}`,
        message: `Your referral for ${referral.job.title} at ${referral.job.company} was updated`,
        link: "/dashboard/member/referrals",
      });
    }
  }

  return updated;
}

/** A hire earns the company's current bonus, due after its waiting period. Leaving HIRED takes it back. */
async function bonusFor(status: ReferralStatus, companyId: string | null, now: Date) {
  const company = status === "HIRED" && companyId ? await prisma.company.findUnique({ where: { id: companyId } }) : null;
  if (!company?.referralBonus) return { bonusAmount: null, bonusCurrency: null, bonusDueAt: null };
  return {
    bonusAmount: company.referralBonus,
    bonusCurrency: company.bonusCurrency,
    bonusDueAt: new Date(now.getTime() + company.bonusWaitDays * 24 * 60 * 60 * 1000),
  };
}

function settleBonus(referral: NonNullable<Awaited<ReturnType<typeof getReferralById>>>, decision: "PAID" | "CANCELLED", now: Date) {
  if (referral.status !== "HIRED" || !referral.bonusAmount) throw new ValidationError("There is no bonus on this referral");
  if (referral.bonusPaidAt) throw new ConflictError("This bonus has already been paid");
  if (decision === "CANCELLED") return { bonusAmount: null, bonusCurrency: null, bonusDueAt: null };
  if (referral.bonusDueAt && referral.bonusDueAt > now) throw new ValidationError("This bonus isn't due yet");
  if (!referral.referrer.isActive || referral.referrer.companyId !== referral.job.companyId) {
    throw new ValidationError(`${referral.referrer.name} no longer works at ${referral.job.company}`);
  }
  return { bonusPaidAt: now };
}

/** Record something that happened to a referral without changing its status. */
export async function logReferralActivity(referralId: string, action: string, performedBy: string, details?: string) {
  await prisma.referralActivity.create({ data: { referralId, action, performedBy, details } });
}

export async function deleteReferral(referralId: string) {
  const referral = await prisma.referral.delete({ where: { id: referralId } });
  if (referral.status !== "DRAFT") {
    await prisma.job.updateMany({
      where: { id: referral.jobId, referralCount: { gt: 0 } },
      data: { referralCount: { decrement: 1 } },
    });
  }
}
