/**
 * Shared AI client, for OpenAI or for NVIDIA's API, which speaks the same
 * protocol. Every call goes through here so that budgets are enforced before
 * the request and usage is recorded after it.
 */

import OpenAI from "openai";
import type { ChatCompletion, ChatCompletionCreateParamsNonStreaming } from "openai/resources/chat/completions";
import { assertWithinBudget, recordUsage } from "./ai.budget.service";

function readProvider() {
  const { NVIDIA_API_KEY, OPENAI_API_KEY, AI_MODEL } = process.env;
  // NVIDIA keys start with nvapi-, so one pasted into OPENAI_API_KEY works too
  const nvidiaKey = NVIDIA_API_KEY || (OPENAI_API_KEY?.startsWith("nvapi-") ? OPENAI_API_KEY : "");
  if (nvidiaKey) {
    return { name: "NVIDIA", apiKey: nvidiaKey, baseURL: process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1", model: AI_MODEL || "poolside/laguna-xs-2.1" };
  }
  return OPENAI_API_KEY ? { name: "OpenAI", apiKey: OPENAI_API_KEY, baseURL: undefined, model: AI_MODEL || "gpt-4o-mini" } : null;
}

const provider = readProvider();
const isNvidia = provider?.name === "NVIDIA";
const openai = provider && new OpenAI({ apiKey: provider.apiKey, baseURL: provider.baseURL, timeout: 45_000, maxRetries: 1 });

/**
 * Requests that hold details about a person. NVIDIA's trial terms forbid sending personal data and
 * let it use what is sent to improve its models, so these need NVIDIA_PERSONAL_DATA="true": for a
 * paid subscription, or for testing with made-up people.
 */
const PERSONAL_OPERATIONS = new Set(["parseResume", "scoreResume", "generateReferralMessage", "generateNudges"]);
const keepsPersonalData = isNvidia && process.env.NVIDIA_PERSONAL_DATA !== "true";

export class AINotAllowedError extends Error {
  constructor() {
    super("Personal data isn't sent to NVIDIA");
    this.name = "AINotAllowedError";
  }
}

/** NVIDIA's free models answer more slowly */
export const AI_TIMEOUT_MS = isNvidia ? 25_000 : 10_000;

/** Profile vectors are made for OpenAI's embedding model only; otherwise the built-in ones are used. */
export const hasEmbeddings = provider?.name === "OpenAI";

export function getOpenAIClient(): OpenAI | null {
  return openai;
}

export function isOpenAIConfigured(): boolean {
  return openai !== null;
}

export interface AIStatus {
  state: "off" | "ready" | "failing";
  reason?: string;
  /** Resumes and messages stay on the built-in rules */
  personalDataOff?: boolean;
}

let lastProblem: string | null = null;
let checkedAt = 0;

function explain(error: unknown): string {
  if (error instanceof OpenAI.APIError) {
    if (error.status === 401 || error.status === 403) return `${provider?.name} rejected the API key.`;
    if (error.status === 404) return `${provider?.name} doesn't offer the model ${provider?.model}.`;
    if (error.code === "insufficient_quota" || error.status === 402) return `The ${provider?.name} account has no credit left.`;
    if (error.status === 429) return `${provider?.name} is limiting how many requests we can send.`;
  }
  return `${provider?.name} couldn't be reached or returned an error.`;
}

/** Remember whether the last request worked, because callers fall back to rules without showing an error. */
async function track<T>(request: Promise<T>): Promise<T> {
  try {
    const result = await request;
    lastProblem = null;
    return result;
  } catch (error) {
    lastProblem = explain(error);
    throw error;
  } finally {
    checkedAt = Date.now();
  }
}

/** Whether AI works right now, checked at most every five minutes. */
export async function getAIStatus(): Promise<AIStatus> {
  if (!openai || !provider) return { state: "off" };
  if (Date.now() - checkedAt > 5 * 60_000) {
    // Looking up a model is free, but NVIDIA answers that without checking the key, so ask it for one word
    const check: Promise<unknown> = isNvidia
      ? openai.chat.completions.create({ model: provider.model, max_tokens: 1, messages: [{ role: "user", content: "Hi" }] })
      : openai.models.retrieve(provider.model);
    await track(check).catch(() => undefined);
  }
  return lastProblem ? { state: "failing", reason: lastProblem } : { state: "ready", personalDataOff: keepsPersonalData };
}

/** The JSON object in an answer that may also hold thinking, a code fence or a sentence around it. */
export function extractJson(content: string): string {
  const answer = content.replace(/<think>[\s\S]*?<\/think>/g, "");
  const start = answer.indexOf("{");
  const end = answer.lastIndexOf("}");
  return start >= 0 && end > start ? answer.slice(start, end + 1) : answer.trim();
}

export async function createChatCompletion(
  operation: string,
  params: Omit<ChatCompletionCreateParamsNonStreaming, "model" | "stream">
): Promise<ChatCompletion> {
  if (!openai || !provider) throw new Error("AI not configured");
  if (keepsPersonalData && PERSONAL_OPERATIONS.has(operation)) throw new AINotAllowedError();
  await assertWithinBudget();
  // Not every NVIDIA model accepts response_format; the prompts ask for JSON as well
  const { response_format, ...rest } = params;
  const completion = await track(openai.chat.completions.create({ ...rest, ...(!isNvidia && { response_format }), model: provider.model }));
  const message = completion.choices[0]?.message;
  if (response_format?.type === "json_object" && message?.content) message.content = extractJson(message.content);
  await recordUsage(operation, provider.model, completion.usage?.prompt_tokens ?? 0, completion.usage?.completion_tokens ?? 0);
  return completion;
}

export async function createEmbedding(input: string): Promise<number[]> {
  if (!openai || !hasEmbeddings) throw new Error("Embeddings not configured");
  await assertWithinBudget();
  const response = await track(openai.embeddings.create({
    model: "text-embedding-3-small",
    input,
    encoding_format: "float",
  }));
  await recordUsage("embedding", "text-embedding-3-small", response.usage?.prompt_tokens ?? 0, 0);
  return response.data[0].embedding;
}
