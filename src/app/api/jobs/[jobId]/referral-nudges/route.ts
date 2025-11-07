import { requireJob } from "@/server/auth/company-scope";
import { authedRoute } from "@/server/http/route";
import { getReferralNudges } from "@/server/modules/nudges/nudge.service";

export const GET = authedRoute<{ jobId: string }>(
  "AI",
  async (_req, user, { jobId }) => {
    await requireJob(jobId, user);
    return getReferralNudges(user.id, jobId);
  },
  { roles: ["MEMBER"] }
);
