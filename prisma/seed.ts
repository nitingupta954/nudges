import "dotenv/config";
import type { ReferralStatus } from "../src/generated/prisma/client";
import { hashPassword } from "../src/server/auth/session";
import { prisma } from "../src/server/db/prisma";
import { parseJobDescription } from "../src/server/modules/jobs/job.parser";
import { calculateCompleteness, sanitizeProfileInput } from "../src/server/modules/members/member.service";

const PASSWORD = "Password123!";
const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

const MEMBERS = [
  { email: "member@nudges.dev", name: "Maya Member", skills: ["react", "typescript", "node.js", "graphql"], pastCompanies: ["Stripe", "Shopify"], domains: ["fintech"], industries: ["fintech"], currentTitle: "Senior Frontend Engineer", location: "San Francisco, CA", experienceLevel: "SENIOR" as const, yearsOfExperience: 8, preferredRoles: ["Frontend Engineer"], linkedinUrl: "https://www.linkedin.com/in/example" },
  { email: "sam@nudges.dev", name: "Sam Rivera", skills: ["python", "machine learning", "pytorch", "sql"], pastCompanies: ["DataWorks"], domains: ["healthcare"], industries: ["healthcare"], currentTitle: "ML Engineer", location: "New York, NY", experienceLevel: "MID" as const, yearsOfExperience: 4, preferredRoles: [], linkedinUrl: null },
  { email: "lee@nudges.dev", name: "Lee Chen", skills: ["figma", "user research", "prototyping"], pastCompanies: ["Pixelcraft"], domains: ["e-commerce"], industries: ["e-commerce"], currentTitle: "Product Designer", location: "Remote", experienceLevel: "MID" as const, yearsOfExperience: 5, preferredRoles: [], linkedinUrl: null },
];

const JOBS = [
  { title: "Senior React Engineer", hiresFrom: ["Stripe", "Plaid"], domain: "fintech", location: "San Francisco, CA", isRemote: false, level: "SENIOR" as const, min: 5, max: 10, salary: [170000, 220000], closes: 1.5, description: "Build payment dashboards used by millions of businesses. Requirements: 5+ years with React, TypeScript and GraphQL, and strong testing habits. Nice to have: Node.js and experience in fintech. We offer health insurance, equity and flexible hours." },
  { title: "Machine Learning Engineer", hiresFrom: ["DataWorks"], domain: "healthcare", location: "New York, NY", isRemote: true, level: "MID" as const, min: 3, max: 6, salary: [150000, 190000], closes: 20, description: "Develop models that help doctors read scans faster. Requirements: Python, PyTorch, machine learning and SQL in production. Preferred: AWS and Docker. You will work closely with clinicians and a small research team." },
  { title: "Product Designer", hiresFrom: ["Shopify", "Pixelcraft"], domain: "e-commerce", location: "Remote", isRemote: true, level: "MID" as const, min: 3, max: 7, salary: [120000, 150000], closes: 5, description: "Design checkout experiences for small merchants. Requirements: Figma, prototyping and user research, plus a portfolio of shipped work. You will run usability studies and work with engineers every day." },
  { title: "Backend Engineer", hiresFrom: ["Shopify"], domain: "saas", location: "Austin, TX", isRemote: false, level: "MID" as const, min: 2, max: 5, salary: [130000, 165000], closes: 30, description: "Own the APIs behind our infrastructure platform. Requirements: Node.js, PostgreSQL and Docker. Preferred: Kubernetes and Redis. We care about clear communication, code review and calm on-call." },
  { title: "Frontend Engineer", hiresFrom: [] as string[], domain: "edtech", location: "Remote", isRemote: true, level: "ENTRY" as const, min: 0, max: 2, salary: [85000, 110000], closes: null, description: "Help students learn with interactive lessons. Requirements: JavaScript, React and CSS. Preferred: TypeScript and accessibility knowledge. This is a great first or second job with a lot of mentoring." },
];

/** Demo sign-ins use nudges.dev addresses, so that is Acme's work email domain. */
const ACME = { name: "Acme", domains: ["nudges.dev", "acme.example"], referralBonus: 2000 };
/** A second company, to show that nothing crosses from one to the other. */
const GLOBEX = { name: "Globex", domains: ["globex.example"], referralBonus: null };

const REFERRALS: { job: number; member: number; name: string; status: ReferralStatus; daysAgo: number }[] = [
  { job: 0, member: 0, name: "Priya Patel", status: "INTERVIEWING", daysAgo: 12 },
  { job: 0, member: 0, name: "Tom Baker", status: "SUBMITTED", daysAgo: 1 },
  { job: 4, member: 0, name: "Ana Silva", status: "HIRED", daysAgo: 25 },
  { job: 1, member: 1, name: "Chris Wong", status: "UNDER_REVIEW", daysAgo: 6 },
  { job: 2, member: 2, name: "Nora Klein", status: "SHORTLISTED", daysAgo: 9 },
  { job: 3, member: 1, name: "Omar Haddad", status: "REJECTED", daysAgo: 18 },
];

/** Demo data from before companies existed had jobs at five made-up employers. Bring them all to Acme. */
async function upgradeOldDemo(recruiterId: string, acmeId: string) {
  const demoEmails = MEMBERS.map((member) => member.email);
  await prisma.user.updateMany({ where: { email: { in: demoEmails } }, data: { companyId: acmeId, approvedAt: new Date(), emailVerifiedAt: new Date() } });
  const old = await prisma.job.findMany({ where: { createdById: recruiterId, companyId: { not: acmeId } }, select: { id: true, title: true, companyId: true } });
  if (old.length === 0) return;
  for (const { id, title } of old) {
    const demo = JOBS.find((job) => job.title === title);
    await prisma.job.update({ where: { id }, data: { company: ACME.name, companyId: acmeId } });
    if (demo) await prisma.jobTag.updateMany({ where: { jobId: id }, data: { targetCompanies: demo.hiresFrom } });
  }
  await prisma.referral.updateMany({
    where: { jobId: { in: old.map((job) => job.id) }, status: "HIRED", bonusAmount: null },
    data: { bonusAmount: ACME.referralBonus, bonusCurrency: "USD", bonusDueAt: new Date(Date.now() + 87 * DAY) },
  });
  await prisma.matchScore.deleteMany({ where: { jobId: { in: old.map((job) => job.id) } } });
  // The migration made a company for each old employer; remove the ones nothing uses any more
  await prisma.company.deleteMany({
    where: { id: { in: old.flatMap((job) => job.companyId ?? []) }, jobs: { none: {} }, users: { none: {} }, domains: { none: {} } },
  });
  console.log(`Moved ${old.length} demo jobs to ${ACME.name}.`);
}

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed demo accounts in production");
  const password = await hashPassword(PASSWORD);
  const now = new Date();
  const company = async ({ domains, ...data }: typeof ACME | typeof GLOBEX) => {
    const saved = await prisma.company.upsert({ where: { name: data.name }, update: {}, create: data });
    await prisma.companyDomain.createMany({ data: domains.map((domain) => ({ domain, companyId: saved.id })), skipDuplicates: true });
    return saved;
  };
  const acme = await company(ACME);
  const globex = await company(GLOBEX);
  const user = (email: string, name: string, role: "ADMIN" | "RECRUITER" | "MEMBER", companyId: string | null = acme.id) => {
    const membership = role === "ADMIN" ? {} : { companyId, approvedAt: now, emailVerifiedAt: now };
    return prisma.user.upsert({ where: { email }, update: membership, create: { email, name, role, password, ...membership } });
  };

  await user("admin@nudges.dev", "Alex Admin", "ADMIN");
  const recruiter = await user("recruiter@nudges.dev", "Riley Recruiter", "RECRUITER");

  // Someone who has signed up and is waiting to be let in
  await prisma.user.upsert({
    where: { email: "pat@nudges.dev" }, update: {},
    create: { email: "pat@nudges.dev", name: "Pat Newcomer", role: "MEMBER", password, companyId: acme.id, memberProfile: { create: {} } },
  });

  const greta = await user("recruiter@globex.example", "Greta Globex", "RECRUITER", globex.id);
  const description = "Plan and run the network that connects our plants. Requirements: Linux, networking and Python. You will be on call one week in six.";
  if ((await prisma.job.count({ where: { companyId: globex.id } })) === 0) await prisma.job.create({
    data: {
      title: "Network Engineer", company: globex.name, companyId: globex.id, description, domain: "manufacturing", location: "Chicago, IL",
      createdById: greta.id, jobTag: { create: { skills: parseJobDescription("Network Engineer", description).skills, domains: ["manufacturing"] } },
    },
  });

  if ((await prisma.job.count({ where: { createdById: recruiter.id } })) > 0) {
    await upgradeOldDemo(recruiter.id, acme.id);
    console.log("Demo data is already there.");
    return;
  }

  const members: { id: string }[] = [];
  for (const { email, name, ...profile } of MEMBERS) {
    const member = await user(email, name, "MEMBER");
    const data = sanitizeProfileInput(profile);
    await prisma.memberProfile.upsert({
      where: { userId: member.id },
      update: {},
      create: { ...(data as object), currentCompany: acme.name, userId: member.id, profileCompleteness: calculateCompleteness({ ...profile, currentCompany: acme.name }) },
    });
    members.push(member);
  }

  const jobs: { id: string }[] = [];
  for (const job of JOBS) {
    const tags = parseJobDescription(job.title, job.description);
    jobs.push(await prisma.job.create({
      data: {
        title: job.title, company: acme.name, companyId: acme.id, description: job.description, domain: job.domain, industry: job.domain,
        location: job.location, isRemote: job.isRemote, experienceLevel: job.level, minExperience: job.min, maxExperience: job.max,
        salaryMin: job.salary[0], salaryMax: job.salary[1], closingDate: job.closes === null ? null : daysFromNow(job.closes),
        createdById: recruiter.id, createdAt: daysFromNow(-28),
        jobTag: { create: {
          skills: tags.skills, domains: [job.domain], industry: job.domain, techStack: tags.techStack,
          keywords: tags.keywords, softSkills: tags.softSkills, targetCompanies: job.hiresFrom, experienceLevel: job.level,
        } },
      },
    }));
  }

  // Browsing activity over the last four weeks, so the analytics pages have something to show
  await prisma.event.createMany({
    data: Array.from({ length: 28 }).flatMap((_, day) =>
      Array.from({ length: 2 + ((day * 7) % 5) }).map((_, i) => ({
        type: "JOB_VIEWED" as const,
        userId: members[(day + i) % members.length].id,
        jobId: jobs[(day * 3 + i) % jobs.length].id,
        createdAt: daysFromNow(-day),
      }))
    ),
  });

  for (const { id } of jobs) {
    const viewCount = await prisma.event.count({ where: { jobId: id, type: "JOB_VIEWED" } });
    await prisma.job.update({ where: { id }, data: { viewCount } });
  }

  for (const { job, member, name, status, daysAgo } of REFERRALS) {
    const at = daysFromNow(-daysAgo);
    const referral = await prisma.referral.create({
      data: {
        jobId: jobs[job].id, referrerId: members[member].id, candidateName: name,
        candidateEmail: `${name.toLowerCase().replace(" ", ".")}@example.com`, relationType: "EX_COLLEAGUE",
        referralNote: "We worked together and I would gladly do it again.", status, submittedAt: at, createdAt: at, lastStatusChange: at,
        hiredAt: status === "HIRED" ? daysFromNow(-3) : null,
        ...(status === "HIRED" && { bonusAmount: acme.referralBonus, bonusCurrency: acme.bonusCurrency, bonusDueAt: daysFromNow(acme.bonusWaitDays - 3) }), rejectedAt: status === "REJECTED" ? daysFromNow(-10) : null,
        statusHistory: [{ status: "SUBMITTED", timestamp: at.toISOString(), note: "Referral submitted" }],
        activities: { create: { action: "Referral submitted", performedBy: members[member].id, timestamp: at } },
      },
    });
    await prisma.job.update({ where: { id: jobs[job].id }, data: { referralCount: { increment: 1 } } });
    await prisma.event.createMany({
      data: (["REFERRAL_STARTED", "REFERRAL_SUBMITTED"] as const).map((type) => ({
        type, userId: members[member].id, jobId: jobs[job].id, referralId: referral.id, createdAt: at,
      })),
    });
  }

  await prisma.nudgeTemplate.createMany({
    skipDuplicates: true,
    data: [
      { name: "skill_match", category: "professional", matchField: "skills", priority: 10, template: "You know {{skills}}. Who have you worked with that does too?" },
      { name: "company_match", category: "professional", matchField: "pastCompanies", priority: 10, template: "You've worked at {{pastCompanies}}. Would a former teammate enjoy this role at {{company}}?" },
      { name: "industry_match", category: "professional", matchField: "domains", priority: 5, template: "You know the {{domains}} world. Who stood out to you there?" },
    ],
  });

  console.log(`Seeded. Log in with password "${PASSWORD}" as:`);
  console.log("  admin@nudges.dev, recruiter@nudges.dev, member@nudges.dev");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
