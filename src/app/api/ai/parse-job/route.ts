import { authedRoute, parseBody } from "@/server/http/route";
import { AIJobTextSchema } from "@/server/http/validation";
import { parseJobDescriptionAI } from "@/server/modules/ai/ai.service";

/** Extract skills, level and domain from a job description. Uses rules when AI is unavailable or over budget. */
export const POST = authedRoute("AI", async (req) => {
  const { title, description } = await parseBody(req, AIJobTextSchema);
  return { success: true, data: await parseJobDescriptionAI(title, description) };
}, { roles: ["RECRUITER", "ADMIN"] });
