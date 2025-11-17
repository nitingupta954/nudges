import { requireJob } from "@/server/auth/company-scope";
import { authedRoute } from "@/server/http/route";
import { z } from "zod";
import { ReferralStatus } from "@/generated/prisma/client";
import { getRankedCandidates } from "@/server/modules/resume/resume.service";

const QuerySchema = z.object({
  status: z.string().transform((s) => s.split(",").filter(Boolean)).pipe(z.array(z.enum(ReferralStatus))).optional(),
  minScore: z.coerce.number().min(0).max(100).default(0),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  sortBy: z.enum(["score", "date", "name"]).default("score"),
});

export const GET = authedRoute<{ jobId: string }>("READ", async (req, user, { jobId }) => {
  const filters = QuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  const job = await requireJob(jobId, user);
  return { jobId, jobTitle: job.title, company: job.company, ...(await getRankedCandidates(jobId, filters)), filters };
}, { roles: ["RECRUITER", "ADMIN"] });
