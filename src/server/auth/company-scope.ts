import { prisma } from "@/server/db/prisma";
import { ApiError } from "@/server/http/errors";
import type { AuthUser } from "./session";

type Viewer = Pick<AuthUser, "role" | "companyId">;

/**
 * Filter that limits jobs (or anything with a companyId) to the viewer's company.
 * Administrators see every company. No company gives a filter that matches nothing,
 * never an empty one that would match everything.
 */
export function companyFilter(user: Viewer): { companyId?: string } {
  return user.role === "ADMIN" ? {} : { companyId: user.companyId ?? "" };
}

/** Load a job in the viewer's company. Other companies' jobs look like they don't exist. */
export async function requireJob(jobId: string, user: Viewer) {
  const job = await prisma.job.findFirst({ where: { id: jobId, ...companyFilter(user) } });
  if (!job) throw new ApiError("This job doesn't exist, or it isn't at your company", 404, "NOT_FOUND");
  return job;
}
