import { companyFilter } from "@/server/auth/company-scope";
import { authedRoute } from "@/server/http/route";
import { prisma } from "@/server/db/prisma";
import { CLOSING_SOON_DAYS } from "@/server/modules/jobs/job.service";
import { resolveMemberId, scoreAllJobsForMember } from "@/server/modules/matching/matching.service";

/** Counts of open jobs, those closing soon, and those that fit the signed-in member. */
export const GET = authedRoute("READ", async (_req, user) => {
  const now = new Date();
  const open = { isActive: true, ...companyFilter(user), OR: [{ closingDate: null }, { closingDate: { gte: now } }] };
  const memberId = user.role === "MEMBER" ? await resolveMemberId(user.id) : null;
  if (memberId) await scoreAllJobsForMember(memberId);

  const [totalJobs, closingSoon, goodFit, saved] = await Promise.all([
    prisma.job.count({ where: open }),
    prisma.job.count({
      where: {
        isActive: true,
        ...companyFilter(user),
        closingDate: { gte: now, lte: new Date(now.getTime() + CLOSING_SOON_DAYS * 24 * 60 * 60 * 1000) },
      },
    }),
    memberId ? prisma.matchScore.count({ where: { memberId, tier: { in: ["HIGH", "MEDIUM"] }, job: open } }) : 0,
    prisma.savedJob.count({ where: { userId: user.id, job: companyFilter(user) } }),
  ]);
  return { totalJobs, closingSoon, goodFit, saved };
});
