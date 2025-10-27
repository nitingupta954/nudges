import { requireJob } from "@/server/auth/company-scope";
import { authedRoute } from "@/server/http/route";
import { summarizeJobDescription } from "@/server/modules/ai/ai.service";

export const GET = authedRoute<{ jobId: string }>("AI", async (_req, user, { jobId }) => {
  const job = await requireJob(jobId, user);
  return summarizeJobDescription(job.title, job.description);
});
