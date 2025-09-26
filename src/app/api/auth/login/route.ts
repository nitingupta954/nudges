import { NextResponse } from "next/server";
import { loginUser } from "@/server/auth/auth.service";
import { AUTH_COOKIE, authCookieOptions, sanitizeAuthInput } from "@/server/auth/session";
import { authErrorResponse } from "@/server/http/errors";
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from "@/server/http/rate-limit";

/**
 * POST: Login a user
 */
/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: User login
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
 *     responses:
 *       200:
 *         description: Login successful
 *       401:
 *         description: Invalid credentials
 */
 
export async function POST(req: Request) {
  const limit = checkRateLimit(req, RATE_LIMITS.AUTH);
  if (!limit.allowed) return rateLimitResponse(limit.resetAt, limit.limit);

  try {
    const body = await req.json();
    const sanitizedInput = sanitizeAuthInput(body);
    const { email, password } = sanitizedInput;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const result = await loginUser(email, password);


    // Create response with user data (without token)
    const response = NextResponse.json({
      user: result.user,
    });

    // Set HTTP-only cookie with the token
    response.cookies.set(AUTH_COOKIE, result.token, authCookieOptions());


    return response;
  } catch (error) {
    console.error("Login error:", error);

    return authErrorResponse(error, (message) =>
      message.includes("Invalid email or password") ? 401 : message.includes("deactivated") ? 403 : 400, "Failed to login");
  }
}
