import { MemberProfile, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db/prisma";

export type ExperienceLevel = "INTERN" | "ENTRY" | "MID" | "SENIOR" | "STAFF" | "PRINCIPAL" | "EXECUTIVE";


// ============================================
// TYPES
// ============================================

export interface MemberProfileInput {
  skills?: string[];
  domains?: string[];
  pastCompanies?: string[];
  experienceLevel?: ExperienceLevel;
  yearsOfExperience?: number;
  primarySkills?: string[];
  industries?: string[];
  currentCompany?: string | null;
  currentTitle?: string | null;
  location?: string | null;
  timezone?: string | null;
  linkedinUrl?: string | null;
  preferredDomains?: string[];
  preferredRoles?: string[];
  preferences?: Record<string, unknown>;
  networkPrefs?: Record<string, boolean | undefined>;
  isOpenToRefer?: boolean;
}

export type MemberProfileResponse = MemberProfile;

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Normalize and deduplicate string arrays
 * - Trims whitespace
 * - Converts to lowercase for consistency
 * - Removes empty strings
 * - Removes duplicates
 */
function normalizeStringArray(arr: string[] | undefined | null): string[] {
  if (!arr) return [];
  return Array.from(new Set(arr.map((item) => item.trim().toLowerCase()).filter(Boolean)));
}

const LIST_FIELDS = [
  "skills", "primarySkills", "domains", "pastCompanies", "industries", "preferredDomains", "preferredRoles",
] as const;
const TEXT_FIELDS = ["currentCompany", "currentTitle", "location", "timezone", "linkedinUrl"] as const;
/** Changes to these fields change match scores. */
const SCORED_FIELDS = [
  "skills", "pastCompanies", "currentCompany", "domains", "industries", "experienceLevel", "yearsOfExperience", "location",
] as const;

/** Case is kept for names people see (companies, roles); matching ignores case anyway. */
const KEEP_CASE = new Set<string>(["pastCompanies", "preferredRoles"]);

function cleanList(field: string, values: string[]): string[] {
  if (!KEEP_CASE.has(field)) return normalizeStringArray(values);
  const seen = new Map<string, string>();
  for (const value of values.map((v) => v.trim()).filter(Boolean)) {
    if (!seen.has(value.toLowerCase())) seen.set(value.toLowerCase(), value);
  }
  return [...seen.values()];
}

/**
 * Clean the given fields. Fields that are not provided stay out of the result,
 * so a partial update never resets the rest of the profile.
 */
export function sanitizeProfileInput(data: MemberProfileInput) {
  const result: Prisma.MemberProfileUncheckedUpdateInput = {};
  for (const field of LIST_FIELDS) {
    const value = data[field];
    if (value !== undefined) result[field] = cleanList(field, value);
  }
  for (const field of TEXT_FIELDS) {
    const value = data[field];
    if (value !== undefined) result[field] = value?.trim() || null;
  }
  if (data.experienceLevel !== undefined) result.experienceLevel = data.experienceLevel;
  if (data.yearsOfExperience !== undefined) result.yearsOfExperience = data.yearsOfExperience;
  if (data.isOpenToRefer !== undefined) result.isOpenToRefer = data.isOpenToRefer;
  if (data.networkPrefs !== undefined) result.networkPrefs = data.networkPrefs as Prisma.InputJsonValue;
  return result;
}

/** 0-100. Weighted towards the fields that matching relies on. */
export function calculateCompleteness(profile: {
  skills: string[];
  pastCompanies: string[];
  domains: string[];
  industries: string[];
  yearsOfExperience: number;
  currentTitle: string | null;
  currentCompany: string | null;
  location: string | null;
  linkedinUrl: string | null;
  preferredRoles: string[];
}): number {
  const parts: [number, boolean][] = [
    [25, profile.skills.length >= 3],
    [15, profile.pastCompanies.length > 0],
    [15, profile.domains.length > 0 || profile.industries.length > 0],
    [10, profile.yearsOfExperience > 0],
    [10, !!profile.currentTitle],
    [5, !!profile.currentCompany],
    [10, !!profile.location],
    [5, !!profile.linkedinUrl],
    [5, profile.preferredRoles.length > 0],
  ];
  return parts.reduce((sum, [points, done]) => sum + (done ? points : 0), 0);
}

// ============================================
// MEMBER PROFILE CRUD OPERATIONS
// ============================================

/**
 * Get member profile by user ID
 * Returns null if not found
 */
export async function getMemberProfileByUserId(
  userId: string
): Promise<MemberProfileResponse | null> {
  return prisma.memberProfile.findUnique({
    where: { userId },
  });
}

/** Get the member profile, creating an empty one for accounts that have none. */
export async function getOrCreateMemberProfile(userId: string): Promise<MemberProfileResponse> {
  return prisma.memberProfile.upsert({ where: { userId }, update: {}, create: { userId } });
}

/**
 * Create or partially update a member profile. Only the provided fields change;
 * preferences are merged key by key. Recomputes completeness and drops cached
 * match scores when a scored field changed.
 */
export async function upsertMemberProfile(
  userId: string,
  data: MemberProfileInput
): Promise<MemberProfileResponse> {
  const existing = await getOrCreateMemberProfile(userId);
  const update = sanitizeProfileInput(data);
  if (data.preferences !== undefined) {
    update.preferences = {
      ...((existing.preferences as Prisma.InputJsonObject | null) ?? {}),
      ...(data.preferences as Prisma.InputJsonObject),
    };
  }
  update.profileCompleteness = calculateCompleteness({ ...existing, ...update } as MemberProfile);

  const profile = await prisma.memberProfile.update({ where: { userId }, data: update });
  if (SCORED_FIELDS.some((field) => data[field] !== undefined)) {
    await prisma.matchScore.deleteMany({ where: { memberId: profile.id } });
  }
  await prisma.event.create({ data: { type: "PROFILE_UPDATED", userId, metadata: { fields: Object.keys(data) } } });
  return profile;
}

/**
 * Delete member profile
 */
export async function deleteMemberProfile(userId: string): Promise<void> {
  await prisma.memberProfile.delete({
    where: { userId },
  });
}

// ============================================
// QUERY OPERATIONS
// ============================================

/**
 * Find members by skills (for nudge matching)
 * Returns members who have at least one matching skill
 */
export async function findMembersBySkills(
  skills: string[],
  options?: {
    excludeUserIds?: string[];
    limit?: number;
    onlyOpenToReferrals?: boolean;
  }
): Promise<MemberProfileResponse[]> {
  const where: Prisma.MemberProfileWhereInput = {
    skills: { hasSome: normalizeStringArray(skills) },
    userId: options?.excludeUserIds ? { notIn: options.excludeUserIds } : undefined,
    isOpenToRefer: options?.onlyOpenToReferrals ?? undefined,
  };

  return prisma.memberProfile.findMany({
    where,
    take: options?.limit ?? 50,
  });
}

/**
 * Find members by domain
 */
export async function findMembersByDomain(
  domains: string[],
  options?: {
    excludeUserIds?: string[];
    limit?: number;
    onlyOpenToReferrals?: boolean;
  }
): Promise<MemberProfileResponse[]> {
  const where: Prisma.MemberProfileWhereInput = {
    domains: { hasSome: normalizeStringArray(domains) },
    userId: options?.excludeUserIds ? { notIn: options.excludeUserIds } : undefined,
    isOpenToRefer: options?.onlyOpenToReferrals ?? undefined,
  };

  return prisma.memberProfile.findMany({
    where,
    take: options?.limit ?? 50,
  });
}

/**
 * Get all member profiles (paginated)
 */
export async function getAllMemberProfiles(options?: {
  page?: number;
  limit?: number;
  onlyOpenToReferrals?: boolean;
}): Promise<{
  profiles: MemberProfileResponse[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const page = options?.page ?? 1;
  const limit = options?.limit ?? 50;

  const where: Prisma.MemberProfileWhereInput = {
    ...(options?.onlyOpenToReferrals && { isOpenToRefer: true }),
  };

  const [profiles, total] = await Promise.all([
    prisma.memberProfile.findMany({
      where,
      take: limit,
      skip: (page - 1) * limit,
    }),
    prisma.memberProfile.count({ where }),
  ]);

  return {
    profiles,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}
