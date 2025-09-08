/** Shapes the API returns to the browser. */

export type Role = "MEMBER" | "RECRUITER" | "ADMIN";

export type ExperienceLevel = "INTERN" | "ENTRY" | "MID" | "SENIOR" | "STAFF" | "PRINCIPAL" | "EXECUTIVE";

export type MatchTier = "HIGH" | "MEDIUM" | "LOW";

export type ReferralStatus =
  | "DRAFT"
  | "PENDING"
  | "SUBMITTED"
  | "VIEWED"
  | "UNDER_REVIEW"
  | "SHORTLISTED"
  | "INTERVIEWING"
  | "OFFERED"
  | "HIRED"
  | "REJECTED"
  | "WITHDRAWN";

export type RelationType =
  | "EX_COLLEAGUE"
  | "COLLEGE_ALUMNI"
  | "FRIEND"
  | "FAMILY"
  | "BOOTCAMP_CONNECTION"
  | "LINKEDIN_CONNECTION"
  | "RELATIVE"
  | "CLASSMATE"
  | "MENTOR"
  | "MENTEE"
  | "OTHER";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt?: string;
  company?: Company | null;
  /** False while an administrator still has to let them in */
  approved?: boolean;
  emailVerified?: boolean;
  canVerifyEmail?: boolean;
}

export interface Company {
  id: string;
  name: string;
  /** Paid to the referrer of a hire; null when there is no bonus */
  referralBonus: number | null;
  bonusCurrency: string;
  bonusWaitDays: number;
}

export interface MemberProfile {
  id: string;
  userId: string;
  skills: string[];
  pastCompanies: string[];
  domains: string[];
  industries: string[];
  experienceLevel: ExperienceLevel;
  yearsOfExperience: number;
  currentCompany: string | null;
  currentTitle: string | null;
  location: string | null;
  timezone: string | null;
  linkedinUrl: string | null;
  preferredDomains: string[];
  preferredRoles: string[];
  isOpenToRefer: boolean;
  networkPrefs: { relativesInTech?: boolean; collegeJuniors?: boolean; bootcampGrads?: boolean } | null;
  preferences: Record<string, unknown>;
  profileCompleteness: number;
}

export interface MatchReason {
  type: string;
  score: number;
  weight: number;
  explanation: string;
}

export interface JobMatch {
  score: number;
  tier: MatchTier;
  reasons: MatchReason[];
  topInferences: string[];
}

export interface JobSummary {
  bullets: string[];
  source: string;
  generatedAt?: string;
}

export interface Job {
  id: string;
  title: string;
  company: string;
  companyId: string | null;
  sourceUrl?: string | null;
  description: string;
  domain: string | null;
  location: string | null;
  isRemote: boolean;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  experienceLevel: ExperienceLevel | null;
  isActive: boolean;
  closingDate: string | null;
  viewCount: number;
  referralCount: number;
  createdById: string;
  createdAt: string;
  isSaved?: boolean;
  aiSummary?: JobSummary | null;
  jobTag?: { skills: string[]; domains: string[]; techStack: string[]; softSkills: string[]; targetCompanies?: string[] } | null;
  match?: JobMatch | null;
  similarity?: number;
}

export interface JobFilters {
  search?: string;
  domain?: string;
  location?: string;
  experienceLevel?: string;
  isRemote?: boolean;
  closingSoon?: boolean;
  goodFit?: boolean;
  saved?: boolean;
  createdBy?: string;
  isActive?: "true" | "false" | "all";
  orderBy?: "createdAt" | "closingDate" | "salaryMax" | "matchScore";
  orderDir?: "asc" | "desc";
  limit?: number;
  offset?: number;
}

export interface Referral {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string | null;
  candidateLinkedIn: string | null;
  hasResume: boolean;
  relationType: RelationType;
  relationshipNote: string | null;
  howLongKnown: string | null;
  workedTogether: boolean;
  workedTogetherAt: string | null;
  note: string | null;
  whyGoodFit: string | null;
  fitScore: number | null;
  status: ReferralStatus;
  statusHistory: { status: ReferralStatus; timestamp: string; note?: string }[];
  activity: { action: string; details: string | null; timestamp: string }[];
  lastStatusChange: string | null;
  submittedAt: string | null;
  bonus: { amount: number; currency: string; dueAt: string | null; paidAt: string | null } | null;
  referrerId: string;
  referrerName: string;
  createdAt: string;
  /** Recruiters and admins only */
  reviewNotes?: string | null;
  rejectionReason?: string | null;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface FunnelMetrics {
  jobViews: number;
  uniqueJobViewers: number;
  nudgesShown: number;
  nudgesClicked: number;
  referralsStarted: number;
  referralsSubmitted: number;
  hiresMade: number;
  overallConversionRate: number;
}

export interface FunnelReport {
  metrics: FunnelMetrics;
  previous: FunnelMetrics;
  series: { date: string; views: number; nudgeClicks: number; referrals: number }[];
}
