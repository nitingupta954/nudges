import { companyFilter } from "@/server/auth/company-scope";
import { authedRoute } from "@/server/http/route";
import { PeriodSchema } from "@/server/http/validation";
import { getFunnelReport } from "@/server/modules/events/event.service";

export const GET = authedRoute("READ", async (req, user) => {
  const { days, jobId } = PeriodSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return { success: true, ...(await getFunnelReport(days, { jobId, ...companyFilter(user) })) };
}, { roles: ["RECRUITER", "ADMIN"] });
