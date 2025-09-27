import type { ExperienceLevel, MatchTier, ReferralStatus, RelationType } from "@/types";

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  INTERN: "Intern",
  ENTRY: "Entry level",
  MID: "Mid level",
  SENIOR: "Senior",
  STAFF: "Staff",
  PRINCIPAL: "Principal",
  EXECUTIVE: "Executive",
};

export const RELATION_LABELS: Record<RelationType, string> = {
  EX_COLLEAGUE: "Former colleague",
  COLLEGE_ALUMNI: "College alumni",
  FRIEND: "Friend",
  FAMILY: "Family",
  BOOTCAMP_CONNECTION: "Bootcamp connection",
  LINKEDIN_CONNECTION: "LinkedIn connection",
  RELATIVE: "Relative",
  CLASSMATE: "Classmate",
  MENTOR: "Mentor",
  MENTEE: "Mentee",
  OTHER: "Other",
};

/** Same limits as the server: 70 and above is a strong match, 40 and above a possible one. */
export const MATCH_LABELS: Record<MatchTier, string> = {
  HIGH: "Strong match",
  MEDIUM: "Possible match",
  LOW: "Weak match",
};

interface StatusMeta {
  label: string;
  /** Badge classes */
  badge: string;
  /** Dot and column colour */
  color: string;
}

const neutral = "bg-muted text-muted-foreground";
const active = "bg-secondary text-brand";
const progress = "bg-info/10 text-info";
const good = "bg-success/10 text-success";

export const STATUS_META: Record<ReferralStatus, StatusMeta> = {
  DRAFT: { label: "Draft", badge: neutral, color: "var(--match-low)" },
  PENDING: { label: "Pending", badge: neutral, color: "var(--match-low)" },
  SUBMITTED: { label: "Submitted", badge: active, color: "var(--primary)" },
  VIEWED: { label: "Viewed", badge: active, color: "var(--chart-4)" },
  UNDER_REVIEW: { label: "Under review", badge: "bg-gold/20 text-warning", color: "var(--gold)" },
  SHORTLISTED: { label: "Shortlisted", badge: progress, color: "var(--info)" },
  INTERVIEWING: { label: "Interviewing", badge: progress, color: "var(--ink)" },
  OFFERED: { label: "Offered", badge: good, color: "var(--chart-3)" },
  HIRED: { label: "Hired", badge: good, color: "var(--success)" },
  REJECTED: { label: "Not selected", badge: "bg-destructive/10 text-destructive", color: "var(--destructive)" },
  WITHDRAWN: { label: "Withdrawn", badge: neutral, color: "var(--match-low)" },
};

/** The path a referral follows when everything goes well. */
export const PIPELINE: ReferralStatus[] = [
  "SUBMITTED",
  "VIEWED",
  "UNDER_REVIEW",
  "SHORTLISTED",
  "INTERVIEWING",
  "OFFERED",
  "HIRED",
];

export const FINAL_STATUSES: ReferralStatus[] = ["HIRED", "REJECTED", "WITHDRAWN"];

/** Statuses a recruiter can set by hand. */
export const REVIEW_STATUSES: ReferralStatus[] = [...PIPELINE.slice(1), "REJECTED"];

export const DOMAIN_SUGGESTIONS = [
  "fintech", "healthcare", "edtech", "e-commerce", "saas", "ai", "cybersecurity", "gaming", "logistics", "media",
];

export const SKILL_SUGGESTIONS = [
  "react", "typescript", "javascript", "node.js", "python", "java", "go", "graphql", "postgresql", "aws", "docker",
  "kubernetes", "next.js", "vue", "angular", "machine learning", "data analysis", "product management", "figma", "sql",
];
