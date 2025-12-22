import { beforeAll, describe, expect, it } from "vitest";
import * as adminCompanies from "@/app/api/admin/companies/route";
import * as adminCompany from "@/app/api/admin/companies/[id]/route";
import * as adminUsers from "@/app/api/admin/users/route";
import * as budget from "@/app/api/ai/budget/route";
import * as parseJob from "@/app/api/ai/parse-job/route";
import * as funnel from "@/app/api/analytics/funnel/route";
import * as login from "@/app/api/auth/login/route";
import * as signup from "@/app/api/auth/signup/route";
import * as verifyEmail from "@/app/api/auth/verify-email/route";
import * as closingCron from "@/app/api/cron/job-closing-reminders/route";
import * as refreshCron from "@/app/api/cron/refresh-member-profiles/route";
import * as emailSend from "@/app/api/email/send/route";
import * as emailTemplate from "@/app/api/email/template/route";
import * as events from "@/app/api/events/route";
import * as candidates from "@/app/api/jobs/[jobId]/candidates/route";
import * as job from "@/app/api/jobs/[jobId]/route";
import * as save from "@/app/api/jobs/[jobId]/save/route";
import * as similar from "@/app/api/jobs/[jobId]/similar/route";
import * as summary from "@/app/api/jobs/[jobId]/summary/route";
import * as jobs from "@/app/api/jobs/route";
import * as stats from "@/app/api/jobs/stats/route";
import * as leaderboard from "@/app/api/leaderboard/route";
import * as score from "@/app/api/matching/score/route";
import * as topMembers from "@/app/api/matching/top-members/[jobId]/route";
import * as message from "@/app/api/messages/generate/route";
import * as notifications from "@/app/api/notifications/route";
import * as interactions from "@/app/api/nudges/interactions/route";
import * as nudge from "@/app/api/nudges/personalized/route";
import * as nudgeStats from "@/app/api/nudges/stats/route";
import * as resume from "@/app/api/referrals/[id]/resume/route";
import * as referral from "@/app/api/referrals/[id]/route";
import * as status from "@/app/api/referrals/[id]/status/route";
import * as referrals from "@/app/api/referrals/route";
import * as achievements from "@/app/api/users/me/achievements/route";
import * as profile from "@/app/api/users/me/profile/route";
import * as password from "@/app/api/users/password/route";
import * as me from "@/app/api/users/me/route";
import { signEmailToken, verifyToken } from "@/server/auth/jwt";
import { prisma } from "@/server/db/prisma";
import { call, createCompany, createUser, JOB } from "./helpers";

type User = Awaited<ReturnType<typeof createUser>>;
let member: User, otherMember: User, recruiter: User, otherRecruiter: User, admin: User;
let jobId: string;

const refer = (user: User, email: string, extra: object = {}) =>
  call(referrals.POST, {
    user,
    body: { jobId, candidateName: "Casey Candidate", candidateEmail: email, relationType: "FRIEND", ...extra },
  });

beforeAll(async () => {
  member = await createUser("MEMBER");
  otherMember = await createUser("MEMBER");
  recruiter = await createUser("RECRUITER");
  otherRecruiter = await createUser("RECRUITER");
  admin = await createUser("ADMIN");
  const created = await call(jobs.POST, { user: recruiter, body: JOB });
  expect(created.status).toBe(201);
  jobId = created.body.job.id;
  await call(profile.PUT, {
    user: member,
    body: { skills: ["React", "TypeScript"], pastCompanies: ["Stripe"], domains: ["fintech"], experienceLevel: "senior", yearsOfExperience: 7 },
  });
});

describe("accounts", () => {
  it("signs up, logs in and rejects a wrong password", async () => {
    const account = { email: "new@test.dev", password: "Str0ng-password", name: "New" };
    expect((await call(signup.POST, { body: account })).status).toBeLessThan(300);
    const ok = await call(login.POST, { body: account });
    expect(ok.status).toBe(200);
    expect(ok.headers.get("set-cookie")).toContain("auth_token=");
    expect((await call(login.POST, { body: { ...account, password: "nope-nope" } })).status).toBe(401);
  });

  it("can't sign up as an admin", async () => {
    const res = await call(signup.POST, { body: { email: "evil@test.dev", password: "Str0ng-password", name: "E", role: "ADMIN" } });
    const user = await prisma.user.findUnique({ where: { email: "evil@test.dev" } });
    expect(res.status >= 400 || user?.role === "MEMBER").toBe(true);
  });

  it("changes a password only when the current one is right", async () => {
    const user = await createUser("MEMBER", "old-password");
    const change = (currentPassword: string) => call(password.PUT, { user, body: { currentPassword, newPassword: "new-password" } });
    expect((await change("wrong-password")).status).toBe(400);
    expect((await change("old-password")).status).toBe(200);
    expect((await change("old-password")).status).toBe(400);
  });

  it("locks out deactivated users at once, and admins can't lock themselves out", async () => {
    const user = await createUser();
    const body = { ids: [user.id], isActive: false };
    expect((await call(adminUsers.PATCH, { user: recruiter, body })).status).toBe(403);
    expect((await call(adminUsers.PATCH, { user: admin, body })).body.updated).toBe(1);
    expect((await call(jobs.GET, { user })).status).toBe(401);
    expect((await call(adminUsers.PATCH, { user: admin, body: { ids: [admin.id], role: "MEMBER" } })).status).toBe(400);
  });
});

describe("profile", () => {
  it("keeps fields that an update leaves out", async () => {
    const before = await call(profile.GET, { user: member });
    const after = await call(profile.PUT, { user: member, body: { location: "Oakland, CA" } });
    expect(after.body.skills).toEqual(before.body.skills);
    expect(after.body.pastCompanies).toEqual(["Stripe"]);
    expect(after.body.profileCompleteness).toBeGreaterThan(before.body.profileCompleteness);
  });
});

describe("jobs", () => {
  it("requires sign-in, and members can't post jobs", async () => {
    expect((await call(jobs.GET)).status).toBe(401);
    expect((await call(jobs.POST, { user: member, body: JOB })).status).toBe(403);
  });

  it("stores every field and parses skills", async () => {
    const { body } = await call(job.GET, { user: member, params: { jobId } });
    expect(body.job).toMatchObject({ domain: "fintech", salaryMin: 150000, experienceLevel: "SENIOR", isSaved: false });
    expect(body.job.jobTag.skills).toEqual(expect.arrayContaining(["react", "typescript", "graphql"]));
  });

  it("filters, sorts by match and reports the viewer's score", async () => {
    const list = (query: Record<string, string>) => call(jobs.GET, { user: member, query });
    const best = await list({ orderBy: "matchScore", goodFit: "true" });
    expect(best.body.jobs[0]).toMatchObject({ id: jobId, match: { tier: "HIGH" } });
    expect((await list({ location: "berlin" })).body.jobs).toHaveLength(0);
    expect((await list({ search: "graphql", location: "san francisco" })).body.jobs).toHaveLength(1);
    expect((await list({ experienceLevel: "ENTRY" })).body.jobs).toHaveLength(0);
  });

  it("saves and lists saved jobs", async () => {
    await call(save.PUT, { user: member, params: { jobId } });
    expect((await call(jobs.GET, { user: member, query: { saved: "true" } })).body.jobs).toHaveLength(1);
    expect((await call(stats.GET, { user: member })).body).toMatchObject({ totalJobs: 1, goodFit: 1, saved: 1 });
    await call(save.DELETE, { user: member, params: { jobId } });
    expect((await call(jobs.GET, { user: member, query: { saved: "true" } })).body.jobs).toHaveLength(0);
  });

  it("lets only the creator or an admin edit", async () => {
    const edit = (user: User) => call(job.PUT, { user, params: { jobId }, body: { salaryMax: 210000 } });
    expect((await edit(otherRecruiter)).status).toBe(403);
    expect((await edit(recruiter)).status).toBe(200);
    expect((await edit(admin)).status).toBe(200);
  });

  it("reads skills again when the description changes, and keeps chosen companies", async () => {
    const id = (await call(jobs.POST, { user: recruiter, body: JOB })).body.job.id;
    const edit = (body: object) => call(job.PUT, { user: recruiter, params: { jobId: id }, body });
    const description = "Requirements: Python, Django and PostgreSQL in production for at least three years, plus clear writing.";
    const { jobTag } = (await edit({ description, sourceUrl: "https://acme.example/jobs/1" })).body.job;
    expect(jobTag.skills).toContain("python");
    expect(jobTag.skills).not.toContain("graphql");
    expect(jobTag.targetCompanies).toEqual(["Stripe"]);
    expect((await edit({ sourceUrl: "" })).body.job.sourceUrl).toBeNull();
    await call(job.DELETE, { user: recruiter, params: { jobId: id } });
  });

  it("works without AI: summary, parsing, similar jobs and messages", async () => {
    expect((await call(summary.GET, { user: member, params: { jobId } })).status).toBe(200);
    const parsed = await call(parseJob.POST, { user: recruiter, body: { title: JOB.title, description: JOB.description } });
    expect(parsed.body.data.source).toBe("static");
    expect((await call(similar.GET, { user: member, params: { jobId } })).body.jobs).toEqual([]);
    const text = await call(message.POST, { user: member, body: { jobId, tone: "casual", platform: "whatsapp" } });
    expect(text.body.message.body).toContain("Acme");
    expect((await call(budget.GET, { user: member })).body.data.platform).toBeUndefined();
  });

  it("deletes a job that has been viewed", async () => {
    const extra = (await call(jobs.POST, { user: recruiter, body: JOB })).body.job.id;
    await call(events.POST, { user: member, body: { type: "JOB_VIEWED", jobId: extra } });
    expect((await call(job.DELETE, { user: recruiter, params: { jobId: extra } })).status).toBe(200);
  });
});

describe("matching and nudges", () => {
  it("scores the signed-in member and hides others' scores", async () => {
    expect((await call(score.GET, { user: member, query: { jobId } })).status).toBe(200);
    expect((await call(score.GET, { user: member, query: { jobId, memberId: otherMember.id } })).status).toBe(403);
    expect((await call(topMembers.GET, { user: recruiter, params: { jobId } })).status).toBe(200);
    expect((await call(topMembers.GET, { user: member, params: { jobId } })).status).toBe(403);
  });

  it("shows a nudge and tracks what the member does with it", async () => {
    const shown = await call(nudge.GET, { user: member, query: { jobId } });
    expect(shown.body.nudge).toMatchObject({ type: "PERSONALIZED", matchTier: "HIGH" });
    const click = { jobId, nudgeId: shown.body.nudge.id, action: "CLICKED" };
    expect((await call(interactions.POST, { user: member, body: click })).body.logged).toBe(true);
    expect((await call(interactions.POST, { user: otherMember, body: click })).body.logged).toBe(false);
    expect((await call(nudgeStats.GET, { user: member })).body.stats).toMatchObject({ totalShown: 1, clicked: 1 });
  });
});

describe("referrals", () => {
  it("keeps drafts private, then submits them", async () => {
    const draft = await refer(member, "draft@x.dev", { status: "DRAFT" });
    const id = draft.body.referral.id;
    expect((await call(referral.GET, { user: recruiter, params: { id } })).status).toBe(404);
    expect((await call(referrals.GET, { user: recruiter })).body.total).toBe(0);
    const sent = await refer(member, "DRAFT@x.dev", { whyGoodFit: "Great engineer" });
    expect(sent.body.referral).toMatchObject({ id, status: "SUBMITTED", whyGoodFit: "Great engineer" });
  });

  it("runs from submission to hire", async () => {
    const { body } = await refer(member, "casey@x.dev", { candidateLinkedIn: "https://linkedin.com/in/casey" });
    const id = body.referral.id;
    expect((await refer(otherMember, "casey@x.dev")).status).toBe(409);
    expect((await call(referral.GET, { user: otherMember, params: { id } })).status).toBe(403);
    expect((await call(notifications.GET, { user: recruiter })).body.unreadCount).toBeGreaterThan(0);

    const move = (user: User, to: string, more: object = {}) => call(status.PUT, { user, params: { id }, body: { status: to, ...more } });
    expect((await move(member, "HIRED")).status).toBe(403);
    expect((await move(recruiter, "INTERVIEWING", { reviewNotes: "Strong" })).status).toBe(200);
    const hired = await move(recruiter, "HIRED");
    expect(hired.body.referral.hiredAt).toBeTruthy();

    const seen = await call(referral.GET, { user: member, params: { id } });
    expect(seen.body.referral.reviewNotes).toBeUndefined();
    expect(seen.body.referral.activity.length).toBe(3);
    expect((await call(notifications.GET, { user: member })).body.unreadCount).toBe(2);
    expect((await call(achievements.GET, { user: member })).body.points).toBe(210);
    expect((await call(leaderboard.GET, { user: member })).body.leaders[0]).toMatchObject({ isYou: true, hires: 1 });
    expect((await call(job.DELETE, { user: recruiter, params: { jobId } })).status).toBe(409);
  });

  it("scores a resume and ranks candidates", async () => {
    const id = (await refer(member, "resume@x.dev")).body.referral.id;
    const form = new FormData();
    const text = "Jordan Lee\njordan@x.dev\nSenior engineer, 8 years of experience with React, TypeScript, GraphQL and Node.js at Stripe.";
    form.set("resume", new File([text], "cv.txt", { type: "text/plain" }));
    expect((await call(resume.POST, { user: member, params: { id }, body: form })).status).toBe(200);

    const bad = new FormData();
    bad.set("resume", new File(["x"], "cv.exe", { type: "application/x-msdownload" }));
    expect((await call(resume.POST, { user: member, params: { id }, body: bad })).status).toBe(400);

    const ranked = await call(candidates.GET, { user: recruiter, params: { jobId } });
    expect(ranked.body.candidates[0]).toMatchObject({ referralId: id, rank: 1 });
    expect(ranked.body.candidates.at(-1).score).toBeNull();
    expect((await call(candidates.GET, { user: member, params: { jobId } })).status).toBe(403);
  });

  it("prepares candidate emails but won't email anyone else", async () => {
    const id = (await refer(member, "mail@x.dev")).body.referral.id;
    const template = await call(emailTemplate.GET, { user: recruiter, query: { referralId: id, status: "SHORTLISTED" } });
    expect(template.body.template).toMatchObject({ to: "mail@x.dev" });
    const send = (to: string) => call(emailSend.POST, { user: recruiter, body: { to, subject: "Hi", body: "Hi", referralId: id } });
    expect((await send("stranger@x.dev")).status).toBe(403);
    expect((await send("mail@x.dev")).status).toBe(503); // SMTP is not configured in tests
  });
});

describe("analytics and cron", () => {
  it("counts the funnel and rejects invented events", async () => {
    await call(events.POST, { user: member, body: { type: "JOB_VIEWED", jobId } });
    expect((await call(events.POST, { user: member, body: { type: "REFERRAL_SUBMITTED", jobId } })).status).toBe(400);
    expect((await call(funnel.GET, { user: member })).status).toBe(403);
    const { body } = await call(funnel.GET, { user: recruiter, query: { days: "7", jobId } });
    expect(body.metrics).toMatchObject({ jobViews: 1, nudgesClicked: 1, hiresMade: 1 });
    expect(body.series.at(-1).views).toBe(1);
  });

  it("requires the secret, reminds once and closes expired jobs", async () => {
    const run = () => call(closingCron.GET, { headers: { authorization: "Bearer test-cron-secret" } });
    expect((await call(closingCron.GET)).status).toBe(401);

    const soon = await prisma.job.create({ data: { title: "Soon", company: "Acme", companyId: (await createCompany()).id, description: "d", createdById: recruiter.id, closingDate: new Date(Date.now() + 36e5) } });
    const expired = await prisma.job.create({ data: { title: "Old", company: "Acme", companyId: (await createCompany()).id, description: "d", createdById: recruiter.id, closingDate: new Date(Date.now() - 36e5) } });
    await call(save.PUT, { user: otherMember, params: { jobId: soon.id } });
    expect((await run()).body.recordsProcessed).toBe(1);
    expect((await run()).body.recordsProcessed).toBe(0);
    expect((await prisma.job.findUniqueOrThrow({ where: { id: expired.id } })).isActive).toBe(false);

    const refreshed = await call(refreshCron.GET, { headers: { authorization: "Bearer test-cron-secret" } });
    expect(refreshed.status).toBe(200);
    expect(await prisma.memberEmbedding.count()).toBeGreaterThan(0);
    expect(await prisma.cronJobLog.count({ where: { status: "completed" } })).toBe(3);
  });
});

describe("companies", () => {
  let globex: string, outsider: User, outsideRecruiter: User, theirJob: string;
  const candidate = (user: User, id: string, email: string, extra: object = {}) =>
    call(referrals.POST, { user, body: { jobId: id, candidateName: "Dana", candidateEmail: email, relationType: "FRIEND", ...extra } });
  const post = async (user: User, extra: object = {}) => (await call(jobs.POST, { user, body: { ...JOB, ...extra } })).body.job;

  beforeAll(async () => {
    globex = (await createCompany("Globex", "globex.dev")).id;
    outsider = await createUser("MEMBER", undefined, globex);
    outsideRecruiter = await createUser("RECRUITER", undefined, globex);
    await call(profile.GET, { user: outsider }); // creates their empty profile
    theirJob = (await post(outsideRecruiter)).id;
  });

  it("keeps people from referring to, or seeing, another company's jobs", async () => {
    expect((await candidate(member, theirJob, "cross@x.dev")).status).toBe(404);
    expect((await candidate(outsider, theirJob, "cross@x.dev")).status).toBe(201);
    const listed = (await call(jobs.GET, { user: outsider })).body.jobs;
    expect(listed.map((j: { id: string }) => j.id)).toEqual([theirJob]);

    const params = { jobId: theirJob };
    const routes = [job.GET, save.PUT, similar.GET, summary.GET];
    for (const route of routes) expect((await call(route, { user: member, params })).status).toBe(404);
    expect((await call(score.GET, { user: member, query: params })).status).toBe(404);
    expect((await call(nudge.GET, { user: member, query: params })).status).toBe(404);
    expect((await call(message.POST, { user: member, body: { ...params, tone: "casual" } })).status).toBe(404);
    expect((await call(events.POST, { user: member, body: { type: "JOB_VIEWED", ...params } })).status).toBe(404);
  });

  it("keeps recruiters to their own company's candidates", async () => {
    const theirs = (await call(referrals.GET, { user: outsideRecruiter })).body;
    expect(theirs.referrals.map((r: { candidateEmail: string }) => r.candidateEmail)).toEqual(["cross@x.dev"]);
    const params = { id: theirs.referrals[0].id };
    expect((await call(referral.GET, { user: recruiter, params })).status).toBe(404);
    expect((await call(status.PUT, { user: recruiter, params, body: { status: "HIRED" } })).status).toBe(404);
    expect((await call(resume.GET, { user: recruiter, params })).status).toBe(404);
    expect((await call(emailTemplate.GET, { user: recruiter, query: { referralId: params.id, status: "VIEWED" } })).status).toBe(404);
    expect((await call(referrals.GET, { user: recruiter, query: { jobId: theirJob } })).body.total).toBe(0);
    for (const route of [candidates.GET, topMembers.GET]) expect((await call(route, { user: recruiter, params: { jobId: theirJob } })).status).toBe(404);
    expect((await call(job.PUT, { user: recruiter, params: { jobId: theirJob }, body: { salaryMax: 210000 } })).status).toBe(404);
    expect((await call(funnel.GET, { user: outsideRecruiter })).body.metrics).toMatchObject({ referralsSubmitted: 1, hiresMade: 0 });
    expect((await call(leaderboard.GET, { user: outsider })).body.leaders).toHaveLength(1);
    expect((await call(topMembers.GET, { user: outsideRecruiter, params: { jobId: theirJob }, query: { minTier: "LOW" } })).body.topMembers).toHaveLength(1);
  });

  it("posts a recruiter's jobs for their own company only", async () => {
    expect(await post(recruiter, { companyId: globex, company: "Globex" })).toMatchObject({ company: "Acme" });
    expect((await call(jobs.POST, { user: admin, body: JOB })).status).toBe(400);
    expect(await post(admin, { companyId: globex })).toMatchObject({ company: "Globex", companyId: globex });
  });

  it("refuses referrals of yourself or a colleague, and by recruiters", async () => {
    const id = (await post(recruiter)).id;
    expect((await candidate(member, id, member.email)).status).toBe(400);
    expect((await candidate(member, id, otherMember.email.toUpperCase())).status).toBe(400);
    expect((await candidate(member, id, "new.starter@test.dev")).body.error).toContain("already works at Acme");
    expect((await candidate(recruiter, id, "someone@x.dev")).status).toBe(403);
  });

  it("credits the first submitted referral, whoever drafted first", async () => {
    const id = (await post(recruiter)).id;
    const draft = (await candidate(member, id, "race@x.dev", { status: "DRAFT" })).body.referral.id;
    expect((await candidate(otherMember, id, "race@x.dev")).status).toBe(201);
    expect((await call(status.PUT, { user: member, params: { id: draft }, body: { status: "SUBMITTED" } })).status).toBe(409);

    const together = await Promise.all([member, otherMember].map((user) => candidate(user, id, "tie@x.dev")));
    expect(together.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it("lets nobody in until they are approved", async () => {
    const body = { email: "waiting@globex.dev", password: "Str0ng-password", name: "Wai", role: "RECRUITER" };
    await call(signup.POST, { body });
    const user = await prisma.user.findUniqueOrThrow({ where: { email: body.email } });
    expect(user).toMatchObject({ companyId: globex, approvedAt: null });
    const cookie = (await call(login.POST, { body })).headers.get("set-cookie")!.match(/auth_token=([^;]+)/)![1];
    const waiting = { token: cookie };
    for (const route of [jobs.GET, referrals.GET, leaderboard.GET]) expect((await call(route, { user: waiting })).status).toBe(403);
    expect((await call(me.GET, { user: waiting })).body).toMatchObject({ approved: false, company: { name: "Globex" } });

    expect((await call(adminUsers.GET, { user: admin, query: { status: "pending", companyId: globex } })).body.total).toBe(1);
    await call(adminUsers.PATCH, { user: admin, body: { ids: [user.id], approve: true } });
    expect((await call(jobs.GET, { user: waiting })).status).toBe(200);
  });

  it("lets employees in by a confirmed work email, but not recruiters", async () => {
    const join = async (email: string, role: string) => {
      await call(signup.POST, { body: { email, password: "Str0ng-password", name: "J", role } });
      const { id } = await prisma.user.findUniqueOrThrow({ where: { email } });
      const token = await signEmailToken(id);
      expect(await verifyToken(token)).toBeNull(); // must not work as a session
      const res = await (verifyEmail.GET as (req: Request) => Promise<Response>)(new Request(`http://localhost/?token=${token}`));
      expect(res.headers.get("location")).toBe("/login?email=confirmed");
      return prisma.user.findUniqueOrThrow({ where: { id } });
    };
    expect((await join("emp@globex.dev", "MEMBER")).approvedAt).not.toBeNull();
    expect((await join("rec@globex.dev", "RECRUITER")).approvedAt).toBeNull();
    expect((await join("someone@gmail.com", "MEMBER")).approvedAt).toBeNull();
    const session = member.token;
    const res = await (verifyEmail.GET as (req: Request) => Promise<Response>)(new Request(`http://localhost/?token=${session}`));
    expect(res.headers.get("location")).toBe("/login?email=expired");
  });

  it("manages companies and picks up people who were waiting for one", async () => {
    await call(signup.POST, { body: { email: "early@initech.dev", password: "Str0ng-password", name: "Early" } });
    const add = (body: object) => call(adminCompanies.POST, { user: admin, body });
    expect((await call(adminCompanies.GET, { user: recruiter })).status).toBe(403);
    expect((await add({ name: "Bad", domains: ["gmail.com"] })).status).toBe(400);
    expect((await add({ name: "Bad", domains: ["globex.dev"] })).status).toBe(409);
    expect((await add({ name: "globex", domains: [] })).status).toBe(409);
    const { id } = (await add({ name: "Initech", domains: ["Initech.dev"] })).body.company;
    expect(await prisma.user.findUniqueOrThrow({ where: { email: "early@initech.dev" } })).toMatchObject({ companyId: id, approvedAt: null });
    expect((await call(adminCompany.PATCH, { user: admin, params: { id }, body: { referralBonus: 500 } })).body.company).toMatchObject({ name: "Initech", referralBonus: 500 });
  });

  it("owes a bonus after the waiting period, to a referrer who still works there", async () => {
    await prisma.company.update({ where: { id: globex }, data: { referralBonus: 1500, bonusWaitDays: 90 } });
    const mover = await createUser("MEMBER", undefined, globex);
    const id = (await candidate(mover, theirJob, "bonus@x.dev")).body.referral.id;
    const change = (user: User, body: object) => call(status.PUT, { user, params: { id }, body });
    const { bonus } = (await change(outsideRecruiter, { status: "HIRED" })).body.referral;
    expect(bonus).toMatchObject({ amount: 1500, currency: "USD", paidAt: null });
    expect(Math.round((Date.parse(bonus.dueAt) - Date.now()) / 864e5)).toBe(90);
    expect((await change(mover, { bonus: "PAID" })).status).toBe(403);
    expect((await change(outsideRecruiter, { bonus: "PAID" })).status).toBe(400); // too early

    await prisma.referral.update({ where: { id }, data: { bonusDueAt: new Date(Date.now() - 1000) } });
    await call(adminUsers.PATCH, { user: admin, body: { ids: [mover.id], companyId: null } });
    expect((await change(outsideRecruiter, { bonus: "PAID" })).status).toBe(400); // has left
    await call(adminUsers.PATCH, { user: admin, body: { ids: [mover.id], companyId: globex } });
    expect((await change(outsideRecruiter, { bonus: "PAID" })).body.referral.bonus.paidAt).toBeTruthy();
    expect((await change(outsideRecruiter, { bonus: "CANCELLED" })).status).toBe(409);
  });
});
