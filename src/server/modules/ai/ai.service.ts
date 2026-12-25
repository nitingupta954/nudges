/**
 * AI Service
 * Handles all AI/ML integrations including:
 * - Job Description Parsing
 * - Semantic Embeddings
 * - Contact Insights
 * - Message Generation
 * - Job Summaries
 */

import crypto from "crypto";
import { AI_TIMEOUT_MS, AINotAllowedError, createChatCompletion, createEmbedding, getOpenAIClient, hasEmbeddings, isOpenAIConfigured } from "./ai.client";
import { AIBudgetExceededError } from "./ai.budget.service";
import { cachedAICall, getCached } from "./ai.cache.service";

export { getOpenAIClient, isOpenAIConfigured };

export type MessageTone = "professional" | "casual" | "enthusiastic" | "friendly";
export type MessagePlatform = "whatsapp" | "linkedin" | "email";

// ============================================
// TYPES & INTERFACES
// ============================================

export interface JobSummary {
  bullets: string[];
  source: "ai" | "static";
  generatedAt: string;
}

export interface ContactInsights {
  roles: string[];
  departments: string[];
  description: string;
  source: "ai" | "static";
  generatedAt: string;
}

export interface JobParseResult {
  requiredSkills: string[];
  preferredSkills: string[];
  experienceRange: { min: number; max: number };
  seniorityLevel: string;
  domain: string;
  industry: string;
  techStack: string[];
  targetCompanies: string[];
  benefits: string[];
  keywords: string[];
  source: "ai" | "static";
  confidence: number;
  parsedAt: string;
}

export interface ProfileEmbedding {
  skillVector: number[];
  experienceVector: number[];
  domainVector: number[];
  combinedVector: number[];
  modelVersion: string;
  generatedAt: string;
}

export interface GeneratedMessage {
  subject: string;
  body: string;
  source: "ai" | "static";
  generatedAt: string;
}

export interface AICallOptions {
  timeout?: number;
  retries?: number;
  maxInputTokens?: number;
}

// ============================================
// CONSTANTS & CONFIGURATION
// ============================================

const AI_LIMITS = {
  maxInputTokens: 2000,
};

const DEFAULT_OPTIONS: AICallOptions = {
  timeout: AI_TIMEOUT_MS,
  retries: 2,
  maxInputTokens: 2000,
};

// ============================================
// PROMPTS
// ============================================

const JD_PARSING_PROMPT = `You are an expert technical recruiter. Parse this job description and extract structured data.

Job Title: {title}
Job Description: {description}

Extract the following in JSON format:
{
  "requiredSkills": ["skill1", "skill2"],
  "preferredSkills": ["skill3", "skill4"],
  "experienceRange": { "min": 2, "max": 5 },
  "seniorityLevel": "intern|entry|mid|senior|staff|principal|executive",
  "domain": "backend|frontend|fullstack|data|ml|devops|product|design|mobile",
  "industry": "fintech|ecommerce|saas|consumer|healthcare|edtech|enterprise",
  "techStack": ["technology1", "technology2"],
  "targetCompanies": ["company1"],
  "benefits": ["benefit1", "benefit2"],
  "keywords": ["keyword1", "keyword2"]
}

Rules:
1. Normalize skill names (e.g., "React.js" → "react", "Node.JS" → "nodejs")
2. Infer seniority from years of experience if not explicit
3. Extract only mentioned technologies, don't infer
4. Return valid JSON only, no markdown`;

const CONTACT_INSIGHTS_PROMPT = `You are an expert recruiter. Given a job posting, identify key people to reach out to for a referral.

Job Title: {jobTitle}
Company: {company}
Job Description: {jobDescription}

Analyze the job and provide:
1. A list of 2-3 key roles/titles of people you should reach out to (e.g., "Hiring Manager", "Team Lead", "Engineering Manager")
2. A list of 2-3 relevant departments they likely belong to (e.g., "Engineering", "Product", "HR")
3. A brief 1-sentence explanation of the best approach to reach out

Format your response EXACTLY as JSON (no markdown, no code blocks):
{
  "roles": ["role1", "role2", "role3"],
  "departments": ["dept1", "dept2", "dept3"],
  "description": "Brief explanation about reaching out"
}`;

const JOB_SUMMARY_PROMPT = `Summarize this job in exactly 3 bullet points. Each bullet should be:
- Under 15 words
- Action-oriented
- Highlight key aspects (tech, impact, team)

Job Title: {title}
Description: {description}

Format as JSON:
{
  "bullets": ["bullet1", "bullet2", "bullet3"]
}`;

const MESSAGE_GENERATION_PROMPT = `Write a short message that {memberName} will send to a friend or former colleague, to tell them about a job at {memberName}'s own company.

- Sender: {memberName}, who works at {company}
- Open job: {jobTitle} at {company}
- Key skills for the job: {skills}
- Background about the sender and the job: {matchReason}
- Tone: {tone}
- Platform: {platform}

Requirements:
1. {platformRules}
2. Write as {memberName}, in the first person ("we're hiring", "my team at {company}"). {memberName} already has a job there and is not applying: never recommend, introduce or describe {memberName} as a candidate.
3. Speak to one reader. You don't know their name, employer or history with the sender, so don't claim any.
4. Offer to refer the reader, or someone they know. Be friendly, not pushy.
5. Use only the facts above. Say nothing about culture, environment, values, reputation, benefits, growth or pay, because you don't know them.
6. No emojis and no placeholders such as [Name]. If there is a sign-off, end with {memberName}.

Format as JSON:
{
  "subject": "Subject line for email",
  "body": "Message body"
}`;

// ============================================
// UTILITY FUNCTIONS
// ============================================

function truncateText(text: string, maxTokens: number): string {
  const maxChars = maxTokens * 4;
  if (text.length <= maxChars) return text;
  return text.substring(0, maxChars) + "...";
}

async function timeout<T>(ms: number): Promise<T> {
  return new Promise((_, reject) => {
    const timer = setTimeout(() => reject(new Error("AI call timeout")), ms);
    timer.unref?.(); // Don't keep the process alive once the call has finished
  });
}

function isRateLimitError(error: unknown): boolean {
  if (error instanceof Error) {
    return (
      error.message.includes("rate_limit") ||
      error.message.includes("429") ||
      error.message.includes("Too Many Requests")
    );
  }
  return false;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function logAICall(
  operation: string,
  success: boolean,
  latencyMs: number,
  source: "ai" | "static",
  error?: string
): void {
  console.log(
    JSON.stringify({
      type: "ai_call",
      operation,
      success,
      latencyMs,
      source,
      error,
      timestamp: new Date().toISOString(),
    })
  );
}

// ============================================
// ROBUST AI CALL WRAPPER
// ============================================

async function robustAICall<T>(
  operation: string,
  aiFunction: () => Promise<T>,
  staticFallback: () => T,
  options: AICallOptions = DEFAULT_OPTIONS
): Promise<T & { source: "ai" | "static" }> {
  const startTime = Date.now();

  if (!isOpenAIConfigured()) {
    logAICall(operation, true, Date.now() - startTime, "static", "OpenAI not configured");
    return { ...staticFallback(), source: "static" as const };
  }

  const retries = options.retries ?? DEFAULT_OPTIONS.retries!;
  const timeoutMs = options.timeout ?? DEFAULT_OPTIONS.timeout!;

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const result = await Promise.race([
        aiFunction(),
        timeout<T>(timeoutMs),
      ]);
      
      logAICall(operation, true, Date.now() - startTime, "ai");
      return { ...result, source: "ai" as const };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      if (error instanceof AIBudgetExceededError || error instanceof AINotAllowedError) {
        logAICall(operation, true, Date.now() - startTime, "static", errorMessage);
        return { ...staticFallback(), source: "static" as const };
      }

      if (isRateLimitError(error)) {
        console.warn(`Rate limit hit, attempt ${attempt + 1}/${retries}`);
        await sleep(1000 * (attempt + 1));
        continue;
      }
      
      console.error(`AI call failed (attempt ${attempt + 1}):`, errorMessage);
    }
  }

  logAICall(operation, false, Date.now() - startTime, "static", "All retries failed");
  return { ...staticFallback(), source: "static" as const };
}

// ============================================
// 1. JOB DESCRIPTION PARSING
// ============================================

export async function parseJobDescriptionAI(
  title: string,
  description: string
): Promise<JobParseResult> {
  return robustAICall(
    "parseJobDescription",
    async () => {
      const truncatedDesc = truncateText(description, AI_LIMITS.maxInputTokens);
      
      const completion = await createChatCompletion("parseJobDescription", {
        messages: [
          {
            role: "system",
            content: "You are a technical recruiter expert. Always respond with valid JSON only.",
          },
          {
            role: "user",
            content: JD_PARSING_PROMPT.replace("{title}", title).replace(
              "{description}",
              truncatedDesc
            ),
          },
        ],
        temperature: 0.1,
        max_tokens: 500,
        response_format: { type: "json_object" },
      });

      const content = completion.choices[0].message.content;
      if (!content) throw new Error("Empty response from OpenAI");

      const parsed = JSON.parse(content);
      return {
        requiredSkills: parsed.requiredSkills || [],
        preferredSkills: parsed.preferredSkills || [],
        experienceRange: parsed.experienceRange || { min: 0, max: 10 },
        seniorityLevel: parsed.seniorityLevel || "mid",
        domain: parsed.domain || "general",
        industry: parsed.industry || "technology",
        techStack: parsed.techStack || [],
        targetCompanies: parsed.targetCompanies || [],
        benefits: parsed.benefits || [],
        keywords: parsed.keywords || [],
        confidence: 0.9,
        parsedAt: new Date().toISOString(),
      } as Omit<JobParseResult, "source">;
    },
    () => generateStaticJobParse(title, description)
  );
}

function generateStaticJobParse(
  title: string,
  description: string
): Omit<JobParseResult, "source"> {
  const fullText = `${title} ${description}`.toLowerCase();

  return {
    requiredSkills: extractSkillsFromText(fullText),
    preferredSkills: [],
    experienceRange: extractExperienceRange(fullText),
    seniorityLevel: inferSeniorityFromTitle(title),
    domain: inferDomainFromText(fullText),
    industry: inferIndustryFromText(fullText),
    techStack: extractSkillsFromText(fullText).slice(0, 10),
    targetCompanies: [],
    benefits: [],
    keywords: extractKeywords(fullText),
    confidence: 0.6,
    parsedAt: new Date().toISOString(),
  };
}

// ============================================
// 2. SEMANTIC EMBEDDINGS
// ============================================

export const EMBEDDING_DIMENSIONS = 1536;
export const STATIC_EMBEDDING_VERSION = "static-v2";
export const AI_EMBEDDING_VERSION = "text-embedding-3-small";

/**
 * Deterministic fallback when OpenAI is unavailable: hashes each word to a
 * dimension, so texts that share words get similar vectors.
 */
export function generateStaticVector(text: string, dimensions: number = EMBEDDING_DIMENSIONS): number[] {
  const vector = new Array<number>(dimensions).fill(0);
  for (const word of text.toLowerCase().match(/[a-z0-9+#.]+/g) ?? []) {
    const token = word.replace(/\.+$/, "");
    if (!token) continue;
    vector[crypto.createHash("md5").update(token).digest().readUInt32BE(0) % dimensions] += 1;
  }
  const magnitude = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
  return magnitude > 0 ? vector.map((v) => v / magnitude) : vector;
}

/**
 * Embed several texts with the same method. Vectors from different versions
 * are not comparable, so the version is returned alongside them.
 */
export async function generateEmbeddings(
  texts: string[]
): Promise<{ vectors: number[][]; modelVersion: string }> {
  if (hasEmbeddings) {
    try {
      const vectors = await Promise.all(texts.map((text) => createEmbedding(truncateText(text || "none", 8000))));
      return { vectors, modelVersion: AI_EMBEDDING_VERSION };
    } catch (error) {
      console.warn("Embedding generation failed, using static vectors:", error instanceof Error ? error.message : error);
    }
  }
  return { vectors: texts.map((text) => generateStaticVector(text)), modelVersion: STATIC_EMBEDDING_VERSION };
}

export async function generateProfileEmbedding(profile: {
  skills: string[];
  currentTitle?: string;
  currentCompany?: string;
  pastCompanies: string[];
  domains: string[];
}): Promise<ProfileEmbedding> {
  const texts = {
    skills: profile.skills.join(", "),
    experience: `${profile.currentTitle || "Professional"} at ${profile.currentCompany || "Company"}. Previously: ${profile.pastCompanies.join(", ") || "Various companies"}`,
    domains: profile.domains.join(", ") || "Technology",
  };

  const { vectors: [skillVector, experienceVector, domainVector], modelVersion } = await generateEmbeddings([
    texts.skills || "general skills",
    texts.experience,
    texts.domains,
  ]);

  const combinedVector = weightedAverageVectors([
    { vector: skillVector, weight: 0.4 },
    { vector: experienceVector, weight: 0.4 },
    { vector: domainVector, weight: 0.2 },
  ]);

  return {
    skillVector,
    experienceVector,
    domainVector,
    combinedVector,
    modelVersion,
    generatedAt: new Date().toISOString(),
  };
}

export function weightedAverageVectors(
  inputs: { vector: number[]; weight: number }[]
): number[] {
  if (inputs.length === 0) return [];

  const dimension = inputs[0].vector.length;
  const result = new Array(dimension).fill(0);
  let totalWeight = 0;

  for (const { vector, weight } of inputs) {
    totalWeight += weight;
    for (let i = 0; i < dimension; i++) {
      result[i] += vector[i] * weight;
    }
  }

  for (let i = 0; i < dimension; i++) {
    result[i] /= totalWeight;
  }

  return result;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error("Vectors must have same dimension");
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) return 0;

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

// ============================================
// 3. CONTACT INSIGHTS EXTRACTION
// ============================================

export async function extractContactInsights(
  jobTitle: string,
  jobDescription: string,
  company?: string
): Promise<ContactInsights> {
  return robustAICall(
    "extractContactInsights",
    async () => {
      const truncatedDesc = truncateText(jobDescription, 2000);

      const completion = await createChatCompletion("extractContactInsights", {
        messages: [
          {
            role: "system",
            content:
              "You are a recruiting expert. Always respond with valid JSON only, no markdown or extra text.",
          },
          {
            role: "user",
            content: CONTACT_INSIGHTS_PROMPT.replace("{jobTitle}", jobTitle)
              .replace("{company}", company || "Unknown")
              .replace("{jobDescription}", truncatedDesc),
          },
        ],
        temperature: 0.3,
        max_tokens: 300,
        response_format: { type: "json_object" },
      });

      const content = completion.choices[0].message.content;
      if (!content) throw new Error("Empty response from OpenAI");

      const parsed = JSON.parse(content);
      return {
        roles: parsed.roles || [],
        departments: parsed.departments || [],
        description: parsed.description || "Reach out to the hiring team.",
        generatedAt: new Date().toISOString(),
      } as Omit<ContactInsights, "source">;
    },
    () => generateStaticContactInsights(jobTitle, jobDescription, company)
  );
}

function generateStaticContactInsights(
  jobTitle: string,
  jobDescription: string,
  company?: string
): Omit<ContactInsights, "source"> {
  const roles: string[] = [];
  const departments: string[] = [];
  const titleLower = jobTitle.toLowerCase();
  const descLower = jobDescription.toLowerCase();

  if (titleLower.includes("manager") || titleLower.includes("lead")) {
    roles.push("Engineering Manager", "Director of Engineering");
  } else if (titleLower.includes("designer")) {
    roles.push("Design Lead", "Product Manager");
  } else if (titleLower.includes("product")) {
    roles.push("Product Manager", "Head of Product");
  } else if (titleLower.includes("data") || titleLower.includes("ml")) {
    roles.push("Data Science Manager", "ML Lead");
  } else {
    roles.push("Hiring Manager", "Team Lead");
  }
  roles.push("HR Recruiter");

  if (descLower.includes("engineer") || descLower.includes("developer")) {
    departments.push("Engineering");
  }
  if (descLower.includes("product")) {
    departments.push("Product");
  }
  if (descLower.includes("design")) {
    departments.push("Design");
  }
  if (descLower.includes("data") || descLower.includes("analytics")) {
    departments.push("Data");
  }
  if (departments.length === 0) {
    departments.push("Hiring Team");
  }
  departments.push("HR/People Ops");

  return {
    roles: roles.slice(0, 3),
    departments: departments.slice(0, 3),
    description: `Reach out to the ${roles[0]} or ${roles[1] || "team lead"} at ${company || "the company"} to discuss this opportunity.`,
    generatedAt: new Date().toISOString(),
  };
}

// ============================================
// 4. AI MESSAGE GENERATION
// ============================================

export async function generateReferralMessage(
  memberName: string,
  job: { title: string; company: string; skills?: string[] },
  matchReason: string,
  style: { tone?: MessageTone; platform?: MessagePlatform } = {}
): Promise<GeneratedMessage> {
  const tone = style.tone ?? "friendly";
  const platform = style.platform ?? "email";
  return robustAICall(
    "generateReferralMessage",
    async () => {
      const completion = await createChatCompletion("generateReferralMessage", {
        messages: [
          {
            role: "system",
            content:
              "You help employees tell people they know about open jobs at their company. Always respond with valid JSON.",
          },
          {
            role: "user",
            content: MESSAGE_GENERATION_PROMPT.replaceAll("{memberName}", () => memberName)
              .replaceAll("{jobTitle}", () => job.title)
              .replaceAll("{company}", () => job.company)
              .replace("{skills}", () => job.skills?.slice(0, 5).join(", ") || "relevant skills")
              .replace("{matchReason}", () => matchReason)
              .replace("{tone}", tone)
              .replace("{platform}", platform)
              .replace("{platformRules}", PLATFORM_RULES[platform]),
          },
        ],
        temperature: 0.4,
        max_tokens: 200,
        response_format: { type: "json_object" },
      });

      const content = completion.choices[0].message.content;
      if (!content) throw new Error("Empty response from OpenAI");

      const parsed = JSON.parse(content);
      return {
        subject: parsed.subject || `Know anyone for this ${job.title} role?`,
        body: parsed.body || `Hey, there's an interesting ${job.title} opportunity at ${job.company}. Let me know if anyone comes to mind!`,
        generatedAt: new Date().toISOString(),
      } as Omit<GeneratedMessage, "source">;
    },
    () => generateTemplateMessage(job, matchReason, tone, platform)
  );
}

const PLATFORM_RULES: Record<MessagePlatform, string> = {
  whatsapp: "WhatsApp: at most 50 words, one short paragraph, no greeting line or sign-off",
  linkedin: "LinkedIn direct message: at most 80 words, 2 short paragraphs",
  email: "Email: at most 100 words, with a greeting and a sign-off",
};

const TONE_COPY: Record<MessageTone, { greeting: string; ask: string; signoff: string }> = {
  professional: {
    greeting: "Hello,",
    ask: "If this suits you or someone you know, I would be glad to make an introduction.",
    signoff: "Best regards",
  },
  friendly: {
    greeting: "Hi there,",
    ask: "If it sounds like you, or someone you know, I'm happy to refer you.",
    signoff: "Thanks",
  },
  casual: {
    greeting: "Hey,",
    ask: "Know anyone? Happy to refer them.",
    signoff: "Cheers",
  },
  enthusiastic: {
    greeting: "Hi!",
    ask: "I'd love to refer you or someone great you know!",
    signoff: "Excited to hear from you",
  },
};

/** Non-AI message, still adapted to tone and platform. */
export function generateTemplateMessage(
  job: { title: string; company: string; skills?: string[] },
  matchReason: string,
  tone: MessageTone = "friendly",
  platform: MessagePlatform = "email"
): Omit<GeneratedMessage, "source"> {
  const copy = TONE_COPY[tone];
  const skills = job.skills?.slice(0, 3).join(", ");
  const pitch = `${job.company} is hiring a ${job.title}${skills ? ` with experience in ${skills}` : ""}${tone === "enthusiastic" ? "!" : "."}`;

  const body = {
    whatsapp: `${copy.greeting.replace(/,$/, " -")} ${pitch} ${copy.ask}`,
    linkedin: `${copy.greeting}\n\n${pitch} ${copy.ask}`,
    email: `${copy.greeting}\n\n${pitch}${matchReason ? ` ${matchReason.replace(/[.!]*$/, ".")}` : ""}\n\n${copy.ask}\n\n${copy.signoff}`,
  }[platform];

  return {
    subject: tone === "professional" ? `${job.title} opportunity at ${job.company}` : `Know anyone for this ${job.title} role?`,
    body,
    generatedAt: new Date().toISOString(),
  };
}

// ============================================
// 5. JOB SUMMARY GENERATION
// ============================================

function summaryKey(title: string, description: string): string {
  return crypto.createHash("md5").update(`${title}:${description}`).digest("hex");
}

/**
 * Summary for list views: the cached AI summary if there is one, otherwise the
 * static one. Never calls the AI, so listing jobs stays fast and free.
 */
export async function getListSummary(title: string, description: string): Promise<JobSummary> {
  const cached = await getCached<JobSummary>("summary", summaryKey(title, description));
  return cached ?? { ...generateStaticSummary(title, description), source: "static" };
}

export async function summarizeJobDescription(title: string, description: string): Promise<JobSummary> {
  return cachedAICall("summary", summaryKey(title, description), () => generateSummary(title, description));
}

async function generateSummary(title: string, description: string): Promise<JobSummary> {
  return robustAICall(
    "summarizeJobDescription",
    async () => {
      const truncatedDesc = truncateText(description, 1500);

      const completion = await createChatCompletion("summarizeJobDescription", {
        messages: [
          { role: "system", content: "You are a concise technical writer. Always respond with valid JSON." },
          {
            role: "user",
            content: JOB_SUMMARY_PROMPT.replace("{title}", title).replace(
              "{description}",
              truncatedDesc
            ),
          },
        ],
        temperature: 0.3,
        max_tokens: 150,
        response_format: { type: "json_object" },
      });

      const content = completion.choices[0].message.content;
      if (!content) throw new Error("Empty response from OpenAI");

      const parsed = JSON.parse(content);
      return {
        bullets: parsed.bullets || [],
        generatedAt: new Date().toISOString(),
      } as Omit<JobSummary, "source">;
    },
    () => generateStaticSummary(title, description)
  );
}

function generateStaticSummary(
  title: string,
  description: string
): Omit<JobSummary, "source"> {
  const bullets: string[] = [];

  const firstSentence = description.split(/[.!?]/)[0]?.trim();
  if (firstSentence && firstSentence.length > 10) {
    bullets.push(
      firstSentence.length > 80
        ? firstSentence.substring(0, 77) + "..."
        : firstSentence
    );
  } else {
    bullets.push(`Work as ${title} in a dynamic team environment`);
  }

  const skillsMatch = description.match(
    /(?:skills?|requirements?|qualifications?)[:\s]+([^.]+)/i
  );
  if (skillsMatch && skillsMatch[1]) {
    const skillsText = skillsMatch[1].trim();
    bullets.push(
      skillsText.length > 80
        ? `Key skills: ${skillsText.substring(0, 70)}...`
        : `Key skills: ${skillsText}`
    );
  } else {
    bullets.push(`Build and deliver high-quality solutions`);
  }

  bullets.push(`Collaborate with cross-functional teams`);

  return {
    bullets: bullets.slice(0, 3),
    generatedAt: new Date().toISOString(),
  };
}

// ============================================
// HELPER FUNCTIONS FOR STATIC PARSING
// ============================================

/** Whole-word match, so "go" is not found in "good" or "ai" in "maintain". */
function containsTerm(text: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i").test(text);
}

const SKILL_PATTERNS = [
  "react", "vue", "angular", "nextjs", "typescript", "javascript", "html", "css",
  "tailwind", "sass", "webpack", "vite",
  "node", "nodejs", "python", "java", "golang", "go", "rust", "ruby", "php",
  "express", "fastapi", "django", "spring", "nestjs",
  "postgresql", "mysql", "mongodb", "redis", "elasticsearch", "dynamodb",
  "prisma", "typeorm", "sequelize",
  "aws", "gcp", "azure", "docker", "kubernetes", "terraform", "jenkins",
  "ci/cd", "github actions",
  "tensorflow", "pytorch", "pandas", "numpy", "spark", "airflow",
  "sql", "data science", "machine learning",
  "react native", "flutter", "swift", "kotlin", "ios", "android",
];

function extractSkillsFromText(text: string): string[] {
  const found: string[] = [];
  const lowerText = text.toLowerCase();

  for (const skill of SKILL_PATTERNS) {
    if (containsTerm(lowerText, skill) && !found.includes(skill)) {
      found.push(skill);
    }
  }

  return found.slice(0, 15);
}

function extractExperienceRange(text: string): { min: number; max: number } {
  const patterns = [
    /(\d+)\s*[-–]\s*(\d+)\s*(?:years?|yrs?)/i,
    /(\d+)\+\s*(?:years?|yrs?)/i,
    /(?:minimum|at least|min)\s*(\d+)\s*(?:years?|yrs?)/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const min = parseInt(match[1], 10);
      const max = match[2] ? parseInt(match[2], 10) : min + 3;
      return { min, max };
    }
  }

  return { min: 0, max: 10 };
}

function inferSeniorityFromTitle(title: string): string {
  const lowerTitle = title.toLowerCase();

  if (lowerTitle.includes("intern")) return "intern";
  if (lowerTitle.includes("junior") || lowerTitle.includes("jr")) return "entry";
  if (lowerTitle.includes("senior") || lowerTitle.includes("sr")) return "senior";
  if (lowerTitle.includes("staff")) return "staff";
  if (lowerTitle.includes("principal") || lowerTitle.includes("architect")) return "principal";
  if (lowerTitle.includes("director") || lowerTitle.includes("vp") || lowerTitle.includes("head")) return "executive";
  if (lowerTitle.includes("lead") || lowerTitle.includes("manager")) return "senior";

  return "mid";
}

function inferDomainFromText(text: string): string {
  const domains: Record<string, string[]> = {
    frontend: ["frontend", "front-end", "react", "vue", "angular", "ui", "ux"],
    backend: ["backend", "back-end", "api", "server", "microservices"],
    fullstack: ["fullstack", "full-stack", "full stack"],
    data: ["data engineer", "data science", "analytics", "etl", "pipeline"],
    ml: ["machine learning", "ml", "deep learning", "ai", "nlp"],
    devops: ["devops", "sre", "infrastructure", "platform", "cloud"],
    mobile: ["mobile", "ios", "android", "react native", "flutter"],
    product: ["product manager", "product owner", "pm"],
    design: ["designer", "ux", "ui design", "figma"],
  };

  const lowerText = text.toLowerCase();

  for (const [domain, keywords] of Object.entries(domains)) {
    if (keywords.some((kw) => containsTerm(lowerText, kw))) {
      return domain;
    }
  }

  return "general";
}

function inferIndustryFromText(text: string): string {
  const industries: Record<string, string[]> = {
    fintech: ["fintech", "financial", "banking", "payments", "trading"],
    ecommerce: ["ecommerce", "e-commerce", "retail", "marketplace"],
    saas: ["saas", "b2b", "enterprise software"],
    consumer: ["consumer", "social", "gaming", "entertainment"],
    healthcare: ["healthcare", "health", "medical", "biotech"],
    edtech: ["edtech", "education", "learning", "training"],
  };

  const lowerText = text.toLowerCase();

  for (const [industry, keywords] of Object.entries(industries)) {
    if (keywords.some((kw) => containsTerm(lowerText, kw))) {
      return industry;
    }
  }

  return "technology";
}

function extractKeywords(text: string): string[] {
  const words = text
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 4)
    .filter((w) => !["about", "their", "which", "would", "could", "should"].includes(w));

  const wordCounts = new Map<string, number>();
  for (const word of words) {
    wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
  }

  return Array.from(wordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word]) => word);
}

// ============================================
// EXPORTS
// ============================================

export {
  generateStaticSummary,
  generateStaticContactInsights,
};