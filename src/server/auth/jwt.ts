import { SignJWT, jwtVerify } from "jose";

/**
 * JWT signing and verification (HS256).
 * Kept free of Node-only and database imports so proxy.ts can use it too.
 */

export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
  /** Issued at, seconds since epoch */
  iat: number;
  /** Expires at, seconds since epoch */
  exp: number;
}

export const TOKEN_EXPIRY_SECONDS = 24 * 60 * 60;

const DEV_SECRET = "nudges-development-only-secret";

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    // Never fall back to a publicly known key: anyone could forge an admin token.
    throw new Error("AUTH_SECRET must be set in production");
  }
  return new TextEncoder().encode(secret || DEV_SECRET);
}

export async function signToken(user: {
  id: string;
  email: string;
  role: string;
}): Promise<string> {
  return new SignJWT({ email: user.email, role: user.role })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_EXPIRY_SECONDS}s`)
    .sign(getSecret());
}

export async function verifyToken(token: string): Promise<TokenPayload | null> {
  const secret = getSecret();
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
    // Tokens made for something else, such as confirming an email, are not sessions
    if (payload.aud || !payload.sub || !payload.exp || !payload.iat) return null;
    return {
      userId: payload.sub,
      email: String(payload.email ?? ""),
      role: String(payload.role ?? ""),
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

const EMAIL_AUDIENCE = "verify-email";

/** Token for the link in a confirmation email. */
export async function signEmailToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(userId)
    .setAudience(EMAIL_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(getSecret());
}

/** The user id in an email confirmation token, or null when it is invalid or expired. */
export async function verifyEmailToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"], audience: EMAIL_AUDIENCE });
    return payload.sub ?? null;
  } catch {
    return null;
  }
}
