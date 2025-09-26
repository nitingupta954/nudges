import { NextResponse } from "next/server";
import { signupUser } from "@/server/auth/auth.service";
import { AUTH_COOKIE, authCookieOptions, sanitizeAuthInput } from "@/server/auth/session";
import { authErrorResponse } from "@/server/http/errors";
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from "@/server/http/rate-limit";

/**
 * POST: Signup a new user
 */
/**
 * @swagger
 * /api/auth/signup:
 *   post:
 *     summary: User signup
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *               name:
 *                 type: string
 *     responses:
 *       201:
 *         description: Signup successful
 *       400:
 *         description: Invalid input
 */
export async function POST(req: Request) {
  const limit = checkRateLimit(req, RATE_LIMITS.AUTH);
  if (!limit.allowed) return rateLimitResponse(limit.resetAt, limit.limit);

  try {
    const body = await req.json();
    const sanitizedInput = sanitizeAuthInput(body);
    const { name, email, password } = sanitizedInput;
    // Role can be MEMBER or RECRUITER (ADMIN is protected)
    const role = body.role === "RECRUITER" ? "RECRUITER" : "MEMBER";

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "Name, email, and password are required" },
        { status: 400 }
      );
    }

    const result = await signupUser(name, email, password, role);

    // Create response with user data (without token)
    const response = NextResponse.json({
      user: result.user,
      message: "Account created successfully",
    });

    // Set HTTP-only cookie with the token (auto-login after signup)
    response.cookies.set(AUTH_COOKIE, result.token, authCookieOptions());

    return response;
  } catch (error) {
    console.error("Signup error:", error);

    return authErrorResponse(error, (message) => (message.includes("already exists") ? 409 : 400), "Failed to create account");
  }
}
