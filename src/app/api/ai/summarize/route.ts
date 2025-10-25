import { authedRoute, parseBody } from "@/server/http/route";
import { AIJobTextSchema } from "@/server/http/validation";
import { summarizeJobDescription } from "@/server/modules/ai/ai.service";

export const POST = authedRoute("AI", async (req) => {
  const { title, description } = await parseBody(req, AIJobTextSchema);
  return { success: true, data: await summarizeJobDescription(title, description) };
});
