/**
 * Shared OpenAI client. Every call goes through here so that budgets are
 * enforced before the request and usage is recorded after it.
 */

import OpenAI from "openai";
import type { ChatCompletion, ChatCompletionCreateParamsNonStreaming } from "openai/resources/chat/completions";
import { assertWithinBudget, recordUsage } from "./ai.budget.service";

const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

export function getOpenAIClient(): OpenAI | null {
  return openai;
}

export function isOpenAIConfigured(): boolean {
  return openai !== null;
}

export async function createChatCompletion(
  operation: string,
  params: Omit<ChatCompletionCreateParamsNonStreaming, "model" | "stream">
): Promise<ChatCompletion> {
  if (!openai) throw new Error("OpenAI not configured");
  await assertWithinBudget();
  const completion = await openai.chat.completions.create({ ...params, model: "gpt-4o-mini" });
  await recordUsage(operation, "gpt-4o-mini", completion.usage?.prompt_tokens ?? 0, completion.usage?.completion_tokens ?? 0);
  return completion;
}

export async function createEmbedding(input: string): Promise<number[]> {
  if (!openai) throw new Error("OpenAI not configured");
  await assertWithinBudget();
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input,
    encoding_format: "float",
  });
  await recordUsage("embedding", "text-embedding-3-small", response.usage?.prompt_tokens ?? 0, 0);
  return response.data[0].embedding;
}
