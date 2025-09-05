-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "referralBonus" INTEGER,
    "bonusCurrency" TEXT NOT NULL DEFAULT 'USD',
    "bonusWaitDays" INTEGER NOT NULL DEFAULT 90,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyDomain" (
    "id" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,

    CONSTRAINT "CompanyDomain_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "User" ADD COLUMN "companyId" TEXT,
ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
ADD COLUMN "approvedAt" TIMESTAMP(3);

ALTER TABLE "Job" ADD COLUMN "companyId" TEXT;

ALTER TABLE "Referral" ADD COLUMN "bonusAmount" INTEGER,
ADD COLUMN "bonusCurrency" TEXT,
ADD COLUMN "bonusDueAt" TIMESTAMP(3),
ADD COLUMN "bonusPaidAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Company_name_key" ON "Company"("name");
CREATE UNIQUE INDEX "CompanyDomain_domain_key" ON "CompanyDomain"("domain");
CREATE INDEX "CompanyDomain_companyId_idx" ON "CompanyDomain"("companyId");
CREATE INDEX "User_companyId_idx" ON "User"("companyId");
CREATE INDEX "Job_companyId_idx" ON "Job"("companyId");

-- AddForeignKey
ALTER TABLE "CompanyDomain" ADD CONSTRAINT "CompanyDomain_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "User" ADD CONSTRAINT "User_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Job" ADD CONSTRAINT "Job_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- One referral per referrer, and one submitted referral per candidate: the first one in counts.
-- Drafts and withdrawn referrals don't block anyone.
DROP INDEX "Referral_jobId_candidateEmail_key";
CREATE UNIQUE INDEX "Referral_jobId_candidateEmail_referrerId_key" ON "Referral"("jobId", "candidateEmail", "referrerId");
CREATE UNIQUE INDEX "Referral_first_submitted_key" ON "Referral"("jobId", "candidateEmail") WHERE "status" NOT IN ('DRAFT', 'WITHDRAWN');

-- Existing data: one company per name used on a job, ignoring case.
INSERT INTO "Company" ("id", "name", "updatedAt")
SELECT 'co_' || md5(lower(trim("company"))), min(trim("company")), CURRENT_TIMESTAMP
FROM "Job" WHERE trim("company") <> '' GROUP BY lower(trim("company"));

UPDATE "Job" SET "companyId" = 'co_' || md5(lower(trim("company"))) WHERE trim("company") <> '';

-- Suggest a company for existing people: the one in their profile, or the only one a recruiter posts for.
-- They typed these themselves, so approvedAt stays empty until an administrator confirms it.
UPDATE "User" u SET "companyId" = c."id"
FROM "MemberProfile" p JOIN "Company" c ON lower(c."name") = lower(trim(p."currentCompany"))
WHERE p."userId" = u."id" AND u."role" <> 'ADMIN';

UPDATE "User" u SET "companyId" = j."companyId"
FROM (SELECT "createdById", min("companyId") AS "companyId" FROM "Job" GROUP BY "createdById" HAVING count(DISTINCT "companyId") = 1) j
WHERE j."createdById" = u."id" AND u."role" = 'RECRUITER' AND u."companyId" IS NULL;
