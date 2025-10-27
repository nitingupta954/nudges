import { authedRoute, parseBody } from "@/server/http/route";
import { ContactInsightsSchema } from "@/server/http/validation";
import { extractContactInsights } from "@/server/modules/ai/ai.service";

export const POST = authedRoute("AI", async (req) => {
  const { jobTitle, jobDescription, company } = await parseBody(req, ContactInsightsSchema);
  return { success: true, data: await extractContactInsights(jobTitle, jobDescription, company) };
});
