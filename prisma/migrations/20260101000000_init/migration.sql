-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'RECRUITER', 'MEMBER');

-- CreateEnum
CREATE TYPE "ExperienceLevel" AS ENUM ('INTERN', 'ENTRY', 'MID', 'SENIOR', 'STAFF', 'PRINCIPAL', 'EXECUTIVE');

-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('PENDING', 'DRAFT', 'SUBMITTED', 'VIEWED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEWING', 'OFFERED', 'HIRED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "RelationType" AS ENUM ('EX_COLLEAGUE', 'COLLEGE_ALUMNI', 'FRIEND', 'FAMILY', 'BOOTCAMP_CONNECTION', 'LINKEDIN_CONNECTION', 'RELATIVE', 'CLASSMATE', 'MENTOR', 'MENTEE', 'OTHER');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('JOB_VIEWED', 'JOB_SEARCHED', 'NUDGE_SHOWN', 'NUDGE_CLICKED', 'NUDGE_DISMISSED', 'MESSAGE_GENERATED', 'MESSAGE_COPIED', 'REFERRAL_STARTED', 'REFERRAL_SUBMITTED', 'REFERRAL_STATUS_CHANGED', 'REFERRAL_WITHDRAWN', 'PROFILE_UPDATED', 'JOB_CREATED', 'JOB_CLOSED', 'JOB_CLOSING_REMINDER', 'SHARE_CLICKED', 'LOGIN', 'SIGNUP', 'LOGOUT');

-- CreateEnum
CREATE TYPE "ParseSource" AS ENUM ('NLP', 'AI', 'MANUAL');

-- CreateEnum
CREATE TYPE "MatchTier" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "NudgeType" AS ENUM ('PERSONALIZED', 'COMPANY_BASED', 'SKILL_BASED', 'INDUSTRY_BASED', 'GENERIC');

-- CreateEnum
CREATE TYPE "InteractionAction" AS ENUM ('VIEWED', 'HOVERED', 'CLICKED', 'SHARE_WHATSAPP', 'SHARE_LINKEDIN', 'SHARE_EMAIL', 'COPY_MESSAGE', 'DISMISSED', 'REFERRED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'MEMBER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "primarySkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pastCompanies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "domains" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "industries" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "experienceLevel" "ExperienceLevel" NOT NULL DEFAULT 'MID',
    "yearsOfExperience" INTEGER NOT NULL DEFAULT 0,
    "seniorityScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "currentCompany" TEXT,
    "currentTitle" TEXT,
    "location" TEXT,
    "timezone" TEXT,
    "linkedinUrl" TEXT,
    "preferredDomains" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredRoles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isOpenToRefer" BOOLEAN NOT NULL DEFAULT true,
    "preferences" JSONB NOT NULL DEFAULT '{}',
    "networkPrefs" JSONB,
    "profileCompleteness" INTEGER NOT NULL DEFAULT 0,
    "lastRefreshedAt" TIMESTAMP(3),
    "lastSynced" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemberProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Job" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "domain" TEXT NOT NULL DEFAULT 'general',
    "industry" TEXT,
    "location" TEXT,
    "isRemote" BOOLEAN NOT NULL DEFAULT false,
    "salaryMin" INTEGER,
    "salaryMax" INTEGER,
    "salaryCurrency" TEXT NOT NULL DEFAULT 'USD',
    "experienceLevel" "ExperienceLevel" NOT NULL DEFAULT 'MID',
    "minExperience" INTEGER,
    "maxExperience" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "closingDate" TIMESTAMP(3),
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "referralCount" INTEGER NOT NULL DEFAULT 0,
    "sourceUrl" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobTag" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "requiredSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "domains" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "industry" TEXT,
    "subDomain" TEXT,
    "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "experienceLevel" "ExperienceLevel" NOT NULL DEFAULT 'MID',
    "seniorityLevel" TEXT,
    "seniorityTerms" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "techStack" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "benefits" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "softSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "certifications" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "educationLevel" TEXT,
    "targetCompanies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "skillWeight" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "domainWeight" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "experienceWeight" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "parserVersion" TEXT NOT NULL DEFAULT 'v1',
    "parseSource" "ParseSource" NOT NULL DEFAULT 'NLP',
    "parsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isManuallyEdited" BOOLEAN NOT NULL DEFAULT false,
    "aiEnhanced" BOOLEAN NOT NULL DEFAULT false,
    "parsingConfidence" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "aiRawResponse" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Referral" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "referrerId" TEXT NOT NULL,
    "candidateName" TEXT NOT NULL,
    "candidateEmail" TEXT NOT NULL,
    "candidatePhone" TEXT,
    "candidateLinkedIn" TEXT,
    "candidateResume" TEXT,
    "parsedResumeData" JSONB,
    "resumeMatchScore" JSONB,
    "fitScore" INTEGER,
    "resumeParsedAt" TIMESTAMP(3),
    "relationType" "RelationType" NOT NULL,
    "relationshipNote" TEXT,
    "howLongKnown" TEXT,
    "workedTogether" BOOLEAN NOT NULL DEFAULT false,
    "workedTogetherAt" TEXT,
    "referralNote" TEXT,
    "whyGoodFit" TEXT,
    "nudgeUsed" TEXT,
    "status" "ReferralStatus" NOT NULL DEFAULT 'DRAFT',
    "statusHistory" JSONB NOT NULL DEFAULT '[]',
    "submittedAt" TIMESTAMP(3),
    "lastStatusChange" TIMESTAMP(3),
    "reviewedBy" TEXT,
    "reviewNotes" TEXT,
    "hiredAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Referral_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "type" "EventType" NOT NULL,
    "userId" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "jobId" TEXT,
    "referralId" TEXT,
    "sessionId" TEXT,
    "ipHash" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NudgeTemplate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "matchField" TEXT NOT NULL,
    "minMatchCount" INTEGER NOT NULL DEFAULT 1,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdBy" TEXT,
    "lastEditedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NudgeTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessageTemplate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isAiGenerated" BOOLEAN NOT NULL DEFAULT false,
    "placeholders" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "variantOf" TEXT,
    "variantName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessageTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CronJobLog" (
    "id" TEXT NOT NULL,
    "jobName" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "duration" INTEGER,
    "recordsProcessed" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "CronJobLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberEmbedding" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "skillVector" DOUBLE PRECISION[],
    "industryVector" DOUBLE PRECISION[],
    "experienceVector" DOUBLE PRECISION[],
    "combinedVector" DOUBLE PRECISION[],
    "modelVersion" TEXT NOT NULL DEFAULT 'v1',
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemberEmbedding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobEmbedding" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "titleVector" DOUBLE PRECISION[],
    "descriptionVector" DOUBLE PRECISION[],
    "skillsVector" DOUBLE PRECISION[],
    "combinedVector" DOUBLE PRECISION[],
    "modelVersion" TEXT NOT NULL DEFAULT 'v1',
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobEmbedding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchScore" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "overallScore" DOUBLE PRECISION NOT NULL,
    "tier" "MatchTier" NOT NULL,
    "skillOverlap" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "companyOverlap" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "industryOverlap" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "seniorityMatch" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "locationProximity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "domainSimilarity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reasons" JSONB NOT NULL DEFAULT '[]',
    "topInferences" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "version" TEXT NOT NULL DEFAULT 'v1',

    CONSTRAINT "MatchScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NudgeLog" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "nudgeType" "NudgeType" NOT NULL,
    "nudgeContent" JSONB NOT NULL,
    "templateUsed" TEXT,
    "matchScore" DOUBLE PRECISION NOT NULL,
    "matchTier" "MatchTier" NOT NULL,
    "reasonsSummary" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "shownAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clickedAt" TIMESTAMP(3),
    "dismissedAt" TIMESTAMP(3),
    "variant" TEXT,
    "experimentId" TEXT,

    CONSTRAINT "NudgeLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NudgeInteraction" (
    "id" TEXT NOT NULL,
    "nudgeLogId" TEXT NOT NULL,
    "action" "InteractionAction" NOT NULL,
    "metadata" JSONB,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NudgeInteraction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferralActivity" (
    "id" TEXT NOT NULL,
    "referralId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "details" TEXT,
    "performedBy" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReferralActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_isActive_idx" ON "User"("isActive");

-- CreateIndex
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "MemberProfile_userId_key" ON "MemberProfile"("userId");

-- CreateIndex
CREATE INDEX "MemberProfile_experienceLevel_idx" ON "MemberProfile"("experienceLevel");

-- CreateIndex
CREATE INDEX "MemberProfile_isOpenToRefer_idx" ON "MemberProfile"("isOpenToRefer");

-- CreateIndex
CREATE INDEX "MemberProfile_updatedAt_idx" ON "MemberProfile"("updatedAt");

-- CreateIndex
CREATE INDEX "MemberProfile_skills_idx" ON "MemberProfile"("skills");

-- CreateIndex
CREATE INDEX "MemberProfile_domains_idx" ON "MemberProfile"("domains");

-- CreateIndex
CREATE INDEX "Job_isActive_idx" ON "Job"("isActive");

-- CreateIndex
CREATE INDEX "Job_company_idx" ON "Job"("company");

-- CreateIndex
CREATE INDEX "Job_domain_idx" ON "Job"("domain");

-- CreateIndex
CREATE INDEX "Job_closingDate_idx" ON "Job"("closingDate");

-- CreateIndex
CREATE INDEX "Job_experienceLevel_idx" ON "Job"("experienceLevel");

-- CreateIndex
CREATE INDEX "Job_createdById_idx" ON "Job"("createdById");

-- CreateIndex
CREATE INDEX "Job_createdAt_idx" ON "Job"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "JobTag_jobId_key" ON "JobTag"("jobId");

-- CreateIndex
CREATE INDEX "JobTag_skills_idx" ON "JobTag"("skills");

-- CreateIndex
CREATE INDEX "JobTag_domains_idx" ON "JobTag"("domains");

-- CreateIndex
CREATE INDEX "JobTag_experienceLevel_idx" ON "JobTag"("experienceLevel");

-- CreateIndex
CREATE INDEX "Referral_referrerId_idx" ON "Referral"("referrerId");

-- CreateIndex
CREATE INDEX "Referral_status_idx" ON "Referral"("status");

-- CreateIndex
CREATE INDEX "Referral_jobId_idx" ON "Referral"("jobId");

-- CreateIndex
CREATE INDEX "Referral_createdAt_idx" ON "Referral"("createdAt");

-- CreateIndex
CREATE INDEX "Referral_submittedAt_idx" ON "Referral"("submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Referral_jobId_candidateEmail_key" ON "Referral"("jobId", "candidateEmail");

-- CreateIndex
CREATE INDEX "Event_type_idx" ON "Event"("type");

-- CreateIndex
CREATE INDEX "Event_userId_idx" ON "Event"("userId");

-- CreateIndex
CREATE INDEX "Event_jobId_idx" ON "Event"("jobId");

-- CreateIndex
CREATE INDEX "Event_referralId_idx" ON "Event"("referralId");

-- CreateIndex
CREATE INDEX "Event_createdAt_idx" ON "Event"("createdAt");

-- CreateIndex
CREATE INDEX "Event_sessionId_idx" ON "Event"("sessionId");

-- CreateIndex
CREATE INDEX "Event_type_createdAt_idx" ON "Event"("type", "createdAt");

-- CreateIndex
CREATE INDEX "Event_userId_type_idx" ON "Event"("userId", "type");

-- CreateIndex
CREATE INDEX "Event_jobId_type_idx" ON "Event"("jobId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "NudgeTemplate_name_key" ON "NudgeTemplate"("name");

-- CreateIndex
CREATE INDEX "NudgeTemplate_isActive_idx" ON "NudgeTemplate"("isActive");

-- CreateIndex
CREATE INDEX "NudgeTemplate_category_idx" ON "NudgeTemplate"("category");

-- CreateIndex
CREATE INDEX "NudgeTemplate_priority_idx" ON "NudgeTemplate"("priority");

-- CreateIndex
CREATE UNIQUE INDEX "MessageTemplate_name_key" ON "MessageTemplate"("name");

-- CreateIndex
CREATE INDEX "MessageTemplate_type_idx" ON "MessageTemplate"("type");

-- CreateIndex
CREATE INDEX "MessageTemplate_isActive_idx" ON "MessageTemplate"("isActive");

-- CreateIndex
CREATE INDEX "CronJobLog_jobName_idx" ON "CronJobLog"("jobName");

-- CreateIndex
CREATE INDEX "CronJobLog_status_idx" ON "CronJobLog"("status");

-- CreateIndex
CREATE INDEX "CronJobLog_startedAt_idx" ON "CronJobLog"("startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "MemberEmbedding_memberId_key" ON "MemberEmbedding"("memberId");

-- CreateIndex
CREATE INDEX "MemberEmbedding_memberId_idx" ON "MemberEmbedding"("memberId");

-- CreateIndex
CREATE UNIQUE INDEX "JobEmbedding_jobId_key" ON "JobEmbedding"("jobId");

-- CreateIndex
CREATE INDEX "JobEmbedding_jobId_idx" ON "JobEmbedding"("jobId");

-- CreateIndex
CREATE INDEX "MatchScore_memberId_idx" ON "MatchScore"("memberId");

-- CreateIndex
CREATE INDEX "MatchScore_jobId_idx" ON "MatchScore"("jobId");

-- CreateIndex
CREATE INDEX "MatchScore_overallScore_idx" ON "MatchScore"("overallScore");

-- CreateIndex
CREATE INDEX "MatchScore_tier_idx" ON "MatchScore"("tier");

-- CreateIndex
CREATE UNIQUE INDEX "MatchScore_memberId_jobId_key" ON "MatchScore"("memberId", "jobId");

-- CreateIndex
CREATE INDEX "NudgeLog_memberId_idx" ON "NudgeLog"("memberId");

-- CreateIndex
CREATE INDEX "NudgeLog_jobId_idx" ON "NudgeLog"("jobId");

-- CreateIndex
CREATE INDEX "NudgeLog_shownAt_idx" ON "NudgeLog"("shownAt");

-- CreateIndex
CREATE INDEX "NudgeLog_variant_idx" ON "NudgeLog"("variant");

-- CreateIndex
CREATE INDEX "NudgeLog_nudgeType_idx" ON "NudgeLog"("nudgeType");

-- CreateIndex
CREATE INDEX "NudgeInteraction_nudgeLogId_idx" ON "NudgeInteraction"("nudgeLogId");

-- CreateIndex
CREATE INDEX "NudgeInteraction_action_idx" ON "NudgeInteraction"("action");

-- CreateIndex
CREATE INDEX "ReferralActivity_referralId_idx" ON "ReferralActivity"("referralId");

-- CreateIndex
CREATE INDEX "ReferralActivity_action_idx" ON "ReferralActivity"("action");

-- AddForeignKey
ALTER TABLE "MemberProfile" ADD CONSTRAINT "MemberProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobTag" ADD CONSTRAINT "JobTag_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_referrerId_fkey" FOREIGN KEY ("referrerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberEmbedding" ADD CONSTRAINT "MemberEmbedding_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "MemberProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobEmbedding" ADD CONSTRAINT "JobEmbedding_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchScore" ADD CONSTRAINT "MatchScore_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "MemberProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchScore" ADD CONSTRAINT "MatchScore_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NudgeLog" ADD CONSTRAINT "NudgeLog_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "MemberProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NudgeLog" ADD CONSTRAINT "NudgeLog_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NudgeInteraction" ADD CONSTRAINT "NudgeInteraction_nudgeLogId_fkey" FOREIGN KEY ("nudgeLogId") REFERENCES "NudgeLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralActivity" ADD CONSTRAINT "ReferralActivity_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "Referral"("id") ON DELETE CASCADE ON UPDATE CASCADE;

