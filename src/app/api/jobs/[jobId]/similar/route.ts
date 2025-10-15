import { requireJob } from "@/server/auth/company-scope";
import { authedRoute } from "@/server/http/route";
import { getSimilarJobs } from "@/server/modules/embeddings/embedding.service";

export const GET = authedRoute<{ jobId: string }>("READ", async (_req, user, { jobId }) => {
  await requireJob(jobId, user);
  return { jobs: await getSimilarJobs(jobId) };
});
