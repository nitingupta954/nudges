/**
 * Validation Middleware
 * Provides schema validation for request bodies, query params, and route params
 */

import { NextResponse } from 'next/server';
import { z } from 'zod';

export type ValidationSchema = z.ZodType;

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  errors?: string[];
}

/**
 * Validate request body against a Zod schema
 */
export async function validateBody<T>(
  req: Request,
  schema: z.ZodType<T>
): Promise<ValidationResult<T>> {
  try {
    const body = await req.json();
    const result = schema.safeParse(body);

    if (!result.success) {
      const errors = result.error.issues.map(
        (err) => `${String(err.path.join('.'))}: ${err.message}`
      );
      return { success: false, errors };
    }

    return { success: true, data: result.data };
  } catch {
    return { success: false, errors: ['Invalid JSON body'] };
  }
}

/**
 * Validate query parameters against a Zod schema
 */
export function validateQuery<T>(
  req: Request,
  schema: z.ZodType<T>
): ValidationResult<T> {
  const { searchParams } = new URL(req.url);
  const params: Record<string, string | string[]> = {};

  searchParams.forEach((value, key) => {
    if (params[key]) {
      // Handle array params
      if (Array.isArray(params[key])) {
        (params[key] as string[]).push(value);
      } else {
        params[key] = [params[key] as string, value];
      }
    } else {
      params[key] = value;
    }
  });

  const result = schema.safeParse(params);

  if (!result.success) {
    const errors = result.error.issues.map(
      (err) => `${String(err.path.join('.'))}: ${err.message}`
    );
    return { success: false, errors };
  }

  return { success: true, data: result.data };
}

/**
 * Create validation error response
 */
export function validationErrorResponse(errors: string[]): NextResponse {
  return NextResponse.json(
    {
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: errors,
    },
    { status: 400 }
  );
}

// ============================================
// Common Validation Schemas
// ============================================

export const PaginationSchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(20),
  offset: z.coerce.number().min(0).default(0),
});

export const IdParamSchema = z.object({
  id: z.string().min(1, 'ID is required'),
});

export const SortSchema = z.object({
  orderBy: z.string().optional(),
  orderDir: z.enum(['asc', 'desc']).default('desc'),
});

/** Query-string boolean. z.coerce.boolean() would turn the string "false" into true. */
const queryBoolean = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');

/** Optional URL that may also be sent as an empty string by forms. */
const optionalUrl = z
  .union([z.literal('').transform(() => undefined), z.url({ protocol: /^https?$/ })])
  .optional();

// ============================================
// Job Validation Schemas
// ============================================

const companyNames = z.array(z.string().trim().min(1).max(100)).max(50);

export const CreateJobSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  /** Administrators only. A recruiter's jobs always belong to their own company. */
  companyId: z.string().optional(),
  /** Other companies this team likes to hire from; used for matching */
  targetCompanies: companyNames.optional(),
  description: z.string().min(50, 'Description must be at least 50 characters').max(50000),
  location: z.string().max(200).optional(),
  isRemote: z.boolean().default(false),
  salaryMin: z.number().int().min(0).optional(),
  salaryMax: z.number().int().min(0).optional(),
  salaryCurrency: z.string().default('USD'),
  experienceLevel: z.enum(['INTERN', 'ENTRY', 'MID', 'SENIOR', 'STAFF', 'PRINCIPAL', 'EXECUTIVE']).optional(),
  minExperience: z.number().int().min(0).optional(),
  maxExperience: z.number().int().min(0).optional(),
  domain: z.string().max(100).optional(),
  industry: z.string().optional(),
  closingDate: z.string().datetime().optional(),
  sourceUrl: optionalUrl,
}).refine(
  (data) => !data.salaryMin || !data.salaryMax || data.salaryMin <= data.salaryMax,
  { message: 'Minimum salary cannot exceed maximum salary', path: ['salaryMin'] }
);


export const UpdateJobSchema = z.object({
  title: z.string().max(200).optional(),
  targetCompanies: companyNames.optional(),
  description: z.string().max(50000).optional(),
  location: z.string().max(200).optional(),
  isRemote: z.boolean().optional(),
  salaryMin: z.number().int().min(0).optional(),
  salaryMax: z.number().int().min(0).optional(),
  salaryCurrency: z.string().optional(),
  experienceLevel: z.enum(['INTERN', 'ENTRY', 'MID', 'SENIOR', 'STAFF', 'PRINCIPAL', 'EXECUTIVE']).optional(),
  minExperience: z.number().int().min(0).optional(),
  maxExperience: z.number().int().min(0).optional(),
  domain: z.string().optional(),
  industry: z.string().optional(),
  closingDate: z.string().datetime().nullable().optional(),
  /** An empty string removes it */
  sourceUrl: z.union([z.literal('').transform(() => null), z.url({ protocol: /^https?$/ }), z.null()]).optional(),
  isActive: z.boolean().optional(),
  reParseTags: z.boolean().optional(),
}).refine(
  (data) => !data.salaryMin || !data.salaryMax || data.salaryMin <= data.salaryMax,
  { message: 'Minimum salary cannot exceed maximum salary', path: ['salaryMin'] }
);

export const JobFiltersSchema = z.object({
  search: z.string().optional(),
  company: z.string().optional(),
  domain: z.string().optional(),
  experienceLevel: z.string().transform((v) => v.toUpperCase()).pipe(
    z.enum(['INTERN', 'ENTRY', 'MID', 'SENIOR', 'STAFF', 'PRINCIPAL', 'EXECUTIVE'])
  ).optional(),
  skills: z.string().transform((s) => s.split(',').filter(Boolean)).optional(),
  isActive: z.enum(['true', 'false', '1', '0', 'all']).default('true')
    .transform((v) => (v === 'all' ? undefined : v === 'true' || v === '1')),
  isRemote: queryBoolean.optional(),
  location: z.string().max(200).optional(),
  closingSoon: queryBoolean.optional(),
  createdBy: z.string().optional(),
  goodFit: queryBoolean.optional(),
  saved: queryBoolean.optional(),
  minSalary: z.coerce.number().optional(),
  maxSalary: z.coerce.number().optional(),
  closingBefore: z.string().datetime().optional(),
  closingAfter: z.string().datetime().optional(),
  limit: z.coerce.number().min(1).max(100).default(20),
  offset: z.coerce.number().min(0).default(0),
  orderBy: z.enum(['createdAt', 'closingDate', 'salaryMax', 'matchScore']).default('createdAt'),
  orderDir: z.enum(['asc', 'desc']).default('desc'),
});

// ============================================
// Referral Validation Schemas
// ============================================

const RELATION_TYPES = [
  'EX_COLLEAGUE', 'COLLEGE_ALUMNI', 'FRIEND', 'FAMILY',
  'BOOTCAMP_CONNECTION', 'LINKEDIN_CONNECTION', 'RELATIVE',
  'CLASSMATE', 'MENTOR', 'MENTEE', 'OTHER',
] as const;

export const CreateReferralSchema = z.object({
  jobId: z.string().min(1, 'Job ID is required'),
  candidateName: z.string().trim().min(1, 'Candidate name is required').max(200),
  candidateEmail: z.string().trim().email('Invalid email address'),
  candidatePhone: z.string().max(50).optional(),
  candidateLinkedIn: optionalUrl,
  candidateResume: optionalUrl,
  relationType: z.enum(RELATION_TYPES),
  relationshipNote: z.string().max(1000).optional(),
  howLongKnown: z.string().max(100).optional(),
  workedTogether: z.boolean().default(false),
  workedTogetherAt: z.string().max(200).optional(),
  referralNote: z.string().max(2000).optional(),
  whyGoodFit: z.string().max(2000).optional(),
  nudgeUsed: z.string().optional(),
  /** DRAFT saves without submitting; the recruiter can't see it yet */
  status: z.enum(['DRAFT', 'SUBMITTED']).default('SUBMITTED'),
});

export const UpdateReferralSchema = z.object({
  status: z.enum([
    'PENDING', 'DRAFT', 'SUBMITTED', 'VIEWED', 'UNDER_REVIEW',
    'SHORTLISTED', 'INTERVIEWING', 'OFFERED', 'HIRED', 'REJECTED', 'WITHDRAWN'
  ]).optional(),
  reviewNotes: z.string().max(2000).optional(),
  rejectionReason: z.string().max(1000).optional(),
  /** PAID records that payroll paid it; CANCELLED that it isn't owed, e.g. the hire left early */
  bonus: z.enum(['PAID', 'CANCELLED']).optional(),
}).refine((data) => data.status || data.reviewNotes !== undefined || data.bonus, {
  message: 'Provide a status, review notes or a bonus decision',
  path: ['status'],
});

export const ReferralFiltersSchema = z.object({
  myJobs: queryBoolean.optional(),
  userId: z.string().optional(),
  jobId: z.string().optional(),
  status: z.enum([
    'PENDING', 'DRAFT', 'SUBMITTED', 'VIEWED', 'UNDER_REVIEW',
    'SHORTLISTED', 'INTERVIEWING', 'OFFERED', 'HIRED', 'REJECTED', 'WITHDRAWN'
  ]).optional(),
  limit: z.coerce.number().min(1).max(200).default(50),
  offset: z.coerce.number().min(0).default(0),
});

// ============================================
// Nudge Validation Schemas
// ============================================

export const NudgeInteractionSchema = z.object({
  jobId: z.string().min(1),
  nudgeId: z.string().optional(),
  action: z.enum([
    'VIEWED', 'HOVERED', 'CLICKED', 'SHARE_WHATSAPP',
    'SHARE_LINKEDIN', 'SHARE_EMAIL', 'COPY_MESSAGE', 'DISMISSED', 'REFERRED'
  ]),
  metadata: z.record(z.string(), z.any()).optional(),
});

// ============================================
// Matching Validation Schemas
// ============================================

export const MatchScoreQuerySchema = z.object({
  /** Member profile ID or user ID; defaults to the signed-in user */
  memberId: z.string().optional(),
  jobId: z.string().min(1, 'Job ID is required'),
});

export const BatchScoreSchema = z.object({
  jobId: z.string().min(1, 'Job ID is required'),
  memberIds: z.array(z.string()).min(1).max(100),
  options: z.object({
    includeReasons: z.boolean().default(true),
    minScore: z.number().min(0).max(100).default(0),
  }).optional(),
});

export const TopMembersQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(10),
  minTier: z.enum(['HIGH', 'MEDIUM', 'LOW']).default('MEDIUM'),
});

// ============================================
// Message Validation Schemas
// ============================================

const MESSAGE_TONES = ['friendly', 'professional', 'casual', 'enthusiastic'] as const;
const MESSAGE_PLATFORMS = ['whatsapp', 'linkedin', 'email'] as const;

export const GenerateMessageSchema = z.object({
  jobId: z.string().min(1),
  template: z.enum(MESSAGE_TONES).optional(),
  tone: z.enum(MESSAGE_TONES).optional(),
  platform: z.enum(MESSAGE_PLATFORMS).default('email'),
  customContext: z.object({
    recipientName: z.string().max(200).optional(),
    additionalNotes: z.string().max(1000).optional(),
  }).optional(),
});

export const AIJobTextSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(50000),
});

export const AIGenerateMessageSchema = z.object({
  jobTitle: z.string().trim().min(1).max(200),
  company: z.string().trim().min(1).max(200),
  skills: z.array(z.string().max(100)).max(50).default([]),
  matchReason: z.string().max(500).optional(),
  tone: z.enum(MESSAGE_TONES).default('friendly'),
  platform: z.enum(MESSAGE_PLATFORMS).default('email'),
});

// ============================================
// Event Validation Schemas
// ============================================

export const CreateEventSchema = z.object({
  // Only what happens in the browser. The server records the rest itself,
  // so analytics can't be inflated with made-up referrals or logins.
  type: z.enum(['JOB_VIEWED', 'JOB_SEARCHED', 'MESSAGE_COPIED', 'REFERRAL_STARTED', 'SHARE_CLICKED']),
  jobId: z.string().optional(),
  referralId: z.string().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
  sessionId: z.string().optional(),
});

// ============================================
// User/Profile Validation Schemas
// ============================================

const tagList = z.array(z.string().trim().max(100)).max(100);

export const UpdateProfileSchema = z.object({
  skills: tagList.optional(),
  primarySkills: tagList.optional(),
  pastCompanies: tagList.optional(),
  domains: tagList.optional(),
  industries: tagList.optional(),
  // "junior" is accepted as an alias because the profile form used to offer it
  experienceLevel: z.preprocess((v) => {
    const level = typeof v === 'string' ? v.toUpperCase() : v;
    return level === 'JUNIOR' ? 'ENTRY' : level;
  }, z.enum(['INTERN', 'ENTRY', 'MID', 'SENIOR', 'STAFF', 'PRINCIPAL', 'EXECUTIVE']).optional()),
  yearsOfExperience: z.number().int().min(0).max(70).optional(),
  currentTitle: z.string().max(200).nullable().optional(),
  location: z.string().max(200).nullable().optional(),
  timezone: z.string().max(100).nullable().optional(),
  linkedinUrl: z.union([z.literal('').transform(() => null), z.url({ protocol: /^https?$/ }), z.null()]).optional(),
  preferredDomains: tagList.optional(),
  preferredRoles: tagList.optional(),
  isOpenToRefer: z.boolean().optional(),
  networkPrefs: z.object({
    relativesInTech: z.boolean().optional(),
    collegeJuniors: z.boolean().optional(),
    bootcampGrads: z.boolean().optional(),
  }).optional(),
  /** Merged key by key into the stored preferences */
  preferences: z.record(z.string(), z.unknown()).optional(),
});

export const UpdateUserSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long').max(128),
});

// ============================================
// Email, Admin and Notification Schemas
// ============================================

const EMAIL_STATUSES = [
  'SUBMITTED', 'VIEWED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEWING', 'OFFERED', 'HIRED', 'REJECTED', 'WITHDRAWN',
] as const;

export const EmailTemplateSchema = z.object({
  referralId: z.string().min(1),
  status: z.enum(EMAIL_STATUSES),
  customMessage: z.string().max(5000).optional(),
  interviewDate: z.string().max(100).optional(),
  interviewTime: z.string().max(100).optional(),
  interviewLocation: z.string().max(500).optional(),
  offerDetails: z.string().max(5000).optional(),
  rejectionReason: z.string().max(2000).optional(),
});

export const SendEmailSchema = z.object({
  to: z.email(),
  subject: z.string().trim().min(1).max(300),
  body: z.string().trim().min(1).max(50000),
  cc: z.union([z.literal('').transform(() => undefined), z.email()]).optional(),
  referralId: z.string().min(1),
});

export const AdminUserFiltersSchema = z.object({
  search: z.string().max(200).optional(),
  role: z.enum(['ADMIN', 'RECRUITER', 'MEMBER']).optional(),
  status: z.enum(['active', 'inactive', 'pending']).optional(),
  companyId: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).default(20),
  offset: z.coerce.number().min(0).default(0),
});

export const AdminUpdateUsersSchema = z.object({
  ids: z.array(z.string()).min(1).max(100),
  role: z.enum(['ADMIN', 'RECRUITER', 'MEMBER']).optional(),
  isActive: z.boolean().optional(),
  /** Move people to a company and let them in; null takes them out of theirs */
  companyId: z.string().min(1).nullable().optional(),
  /** Let people into the company they are already assigned to */
  approve: z.literal(true).optional(),
}).refine(({ ids: _ids, ...change }) => Object.values(change).some((value) => value !== undefined), { message: 'Nothing to change' });

const domainName = z.string().trim().toLowerCase().regex(/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/, 'Enter a domain such as acme.com');

const companyFields = {
  name: z.string().trim().min(1, 'Name is required').max(200),
  domains: z.array(domainName).max(20).transform((domains) => [...new Set(domains)]),
  referralBonus: z.number().int().min(1).max(1_000_000).nullable(),
  bonusCurrency: z.enum(['USD', 'EUR', 'GBP', 'INR']),
  bonusWaitDays: z.number().int().min(0).max(365),
};
export const CompanySchema = z.object({
  ...companyFields,
  referralBonus: companyFields.referralBonus.default(null),
  bonusCurrency: companyFields.bonusCurrency.default('USD'),
  bonusWaitDays: companyFields.bonusWaitDays.default(90),
});
export const UpdateCompanySchema = z.object(companyFields).partial();

export const MarkNotificationsReadSchema = z.object({ ids: z.array(z.string()).max(200).optional() });

export const PeriodSchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
  jobId: z.string().optional(),
});

// ============================================
// Contact Insights Validation Schema
// ============================================

export const ContactInsightsSchema = z.object({
  jobTitle: z.string().min(1, 'Job title is required'),
  jobDescription: z.string().min(1, 'Job description is required'),
  company: z.string().optional(),
});
