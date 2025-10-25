import { authedRoute, parseBody } from "@/server/http/route";
import { AIGenerateMessageSchema } from "@/server/http/validation";
import { generateReferralMessage } from "@/server/modules/ai/ai.service";

/** Write a referral message from free text. To write one for a stored job, use /api/messages/generate. */
export const POST = authedRoute("AI", async (req, user) => {
  const { jobTitle, company, skills, matchReason, tone, platform } = await parseBody(req, AIGenerateMessageSchema);
  const data = await generateReferralMessage(
    user.name,
    { title: jobTitle, company, skills },
    matchReason ?? "You might know someone great for this role",
    { tone, platform }
  );
  return { success: true, data };
});
