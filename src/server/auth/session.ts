import { prisma } from "@/server/db/prisma";
import { User } from "@/generated/prisma";
import { signToken, verifyToken, TOKEN_EXPIRY_SECONDS, type TokenPayload } from "./jwt";
import bcrypt from "bcrypt";
import crypto from "crypto";
import { promisify } from "util";

// ============================================
// TYPES
// ============================================

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: string;
  companyId: string | null;
  /** Whether they may use their company's data. Always true for administrators. */
  approved: boolean;
}

export type { TokenPayload };
export { verifyToken, TOKEN_EXPIRY_SECONDS };

// ============================================
// PASSWORD HASHING
// ============================================

/** OWASP's recommendation for PBKDF2 with SHA-512. Stored with each hash, so it can be raised again. */
const PBKDF2_ITERATIONS = 210_000;
/** Hashes written as "salt:hash", before the count was stored, used this many. */
const OLD_ITERATIONS = 10_000;
const PBKDF2_KEY_LENGTH = 64;
const SALT_BYTES = 16;

export const MIN_PASSWORD_LENGTH = 8;

const pbkdf2 = promisify(crypto.pbkdf2);

/** Hash a password using PBKDF2, as iterations:salt:hash. */
export async function hashPassword(password: string): Promise<string> {
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long`);
  }
  const salt = crypto.randomBytes(SALT_BYTES).toString("hex");
  const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEY_LENGTH, "sha512");
  return `${PBKDF2_ITERATIONS}:${salt}:${hash.toString("hex")}`;
}

/** The first accounts have bcrypt hashes ("$2b$..."). */
const isBcrypt = (storedHash: string) => storedHash.startsWith("$2");

/** Whether a stored hash is weaker than the ones made today, so it can be replaced at the next sign-in. */
export function isOutdatedHash(storedHash: string): boolean {
  return !storedHash.startsWith(`${PBKDF2_ITERATIONS}:`);
}

/** Verify a password against a stored hash of any age. */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!password || !storedHash) return false;
  if (isBcrypt(storedHash)) return bcrypt.compare(password, storedHash);

  const parts = storedHash.split(":");
  const [iterations, salt, originalHash] = parts.length === 3 ? [Number(parts[0]), parts[1], parts[2]] : [OLD_ITERATIONS, parts[0], parts[1]];
  if (!iterations || !salt || !originalHash) return false;

  const expected = Buffer.from(originalHash, "hex");
  const actual = await pbkdf2(password, salt, iterations, PBKDF2_KEY_LENGTH, "sha512");
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

// ============================================
// TOKENS & COOKIES
// ============================================

export const AUTH_COOKIE = "auth_token";

export function generateToken(user: Pick<AuthUser, "id" | "email" | "role">): Promise<string> {
  return signToken(user);
}

/** Cookie options for the session token. The cookie lives exactly as long as the JWT. */
export function authCookieOptions(maxAge: number = TOKEN_EXPIRY_SECONDS) {
  return {
    httpOnly: true,
    // Browsers such as Safari drop Secure cookies on http://localhost (e.g. the Docker setup)
    secure: process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_APP_URL?.startsWith("http://localhost"),
    sameSite: "lax" as const,
    maxAge,
    path: "/",
  };
}

function readToken(req: Request): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) return authHeader.substring(7);

  const match = req.headers.get("cookie")?.match(/(?:^|;\s*)auth_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

// ============================================
// USER AUTHENTICATION
// ============================================

/**
 * Get the current user from the Authorization header or session cookie.
 * The user is re-read from the database so that role changes and deactivation
 * apply immediately instead of when the token expires.
 */
export async function getCurrentUser(req: Request): Promise<AuthUser | null> {
  const token = readToken(req);
  if (!token) return null;

  const payload = await verifyToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, email: true, name: true, role: true, isActive: true, companyId: true, approvedAt: true },
  });
  if (!user?.isActive) return null;

  return {
    id: user.id, email: user.email, name: user.name, role: user.role, companyId: user.companyId,
    approved: user.role === "ADMIN" || (user.companyId !== null && user.approvedAt !== null),
  };
}

/**
 * Require authentication - throws if not authenticated
 */
export async function requireAuth(req: Request): Promise<AuthUser> {
  const user = await getCurrentUser(req);
  if (!user) throw new Error("Unauthorized");
  return user;
}

/**
 * Require specific role(s) - throws error if user doesn't have required role
 */
export async function requireRole(
  req: Request,
  allowedRoles: string[]
): Promise<AuthUser> {
  const user = await requireAuth(req);

  if (!allowedRoles.includes(user.role)) {
    throw new Error("Forbidden: Insufficient permissions");
  }

  return user;
}

/**
 * Require admin role
 */
export async function requireAdmin(req: Request): Promise<AuthUser> {
  return requireRole(req, ["ADMIN"]);
}

/**
 * Require recruiter or admin role
 */
export async function requireRecruiterOrAdmin(req: Request): Promise<AuthUser> {
  return requireRole(req, ["ADMIN", "RECRUITER"]);
}

// ============================================
// USER LOOKUP
// ============================================

/**
 * Find user by email
 */
export async function findUserByEmail(email: string): Promise<User | null> {
  if (!email) {
    return null;
  }

  return prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });
}

/**
 * Find user by ID
 */
export async function findUserById(userId: string): Promise<User | null> {
  if (!userId) {
    return null;
  }

  return prisma.user.findUnique({
    where: { id: userId },
  });
}

/**
 * Get user with member profile
 */
export async function getUserWithProfile(userId: string) {
  if (!userId) {
    return null;
  }

  return prisma.user.findUnique({
    where: { id: userId },
    include: { memberProfile: true },
  });
}

// ============================================
// VALIDATION HELPERS
// ============================================

/**
 * Validate email format
 */
export function isValidEmail(email: string): boolean {
  if (!email) {
    return false;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate password strength
 */
export function isValidPassword(password: string): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!password) {
    errors.push("Password is required");
    return { valid: false, errors };
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    errors.push(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long`);
  }

  if (password.length > 128) {
    errors.push("Password must be less than 128 characters");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Sanitize user input (remove leading/trailing whitespace, lowercase email)
 */
export function sanitizeAuthInput(input: {
  email?: string;
  password?: string;
  name?: string;
}): {
  email?: string;
  password?: string;
  name?: string;
} {
  return {
    email: input.email?.trim().toLowerCase(),
    password: input.password, // Don't trim passwords
    name: input.name?.trim(),
  };
}