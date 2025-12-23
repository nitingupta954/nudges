import type { Role } from "@/generated/prisma/client";
import { generateToken, hashPassword } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";

let counter = 0;

/** Everyone works here unless a test says otherwise. test.dev is its email domain. */
export const createCompany = (name = "Acme", domain = "test.dev") =>
  prisma.company.upsert({ where: { name }, update: {}, create: { name, domains: { create: { domain } } } });

export async function createUser(role: Role = "MEMBER", password = "correct-horse", companyId?: string) {
  const company = role === "ADMIN" ? null : (companyId ?? (await createCompany()).id);
  const n = ++counter;
  const user = await prisma.user.create({
    data: { email: `user${n}-${Date.now()}@test.dev`, name: `User ${n}`, role, password: await hashPassword(password), companyId: company, approvedAt: company && new Date() },
  });
  return { ...user, token: await generateToken(user) };
}

type Handler = (req: Request, context: { params: Promise<never> }) => Promise<Response>;

/** Call a route handler the way Next.js would. */
export async function call(
  handler: unknown,
  options: { user?: { token: string }; body?: unknown; query?: Record<string, string>; params?: Record<string, string>; headers?: HeadersInit } = {}
) {
  const headers = new Headers(options.headers);
  if (options.user) headers.set("authorization", `Bearer ${options.user.token}`);
  const isForm = options.body instanceof FormData;
  const req = new Request(`http://localhost/api?${new URLSearchParams(options.query)}`, {
    method: options.body === undefined ? "GET" : "POST",
    headers,
    body: isForm ? (options.body as FormData) : options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const res = await (handler as Handler)(req, { params: Promise.resolve(options.params ?? {}) as Promise<never> });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: res.status, body: (await res.json()) as any, headers: res.headers };
}

export const JOB = {
  title: "Senior React Engineer",
  targetCompanies: ["Stripe"],
  description: "Requirements: 5+ years with React, TypeScript and GraphQL. Nice to have: Node.js. Build payment dashboards in fintech.",
  location: "San Francisco, CA",
  experienceLevel: "SENIOR",
  domain: "fintech",
  salaryMin: 150000,
  salaryMax: 200000,
};
