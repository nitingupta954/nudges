import { NextResponse } from "next/server";
import { AUTH_COOKIE, authCookieOptions, getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";

/**
 * POST: Logout user by clearing the auth cookie
 */
/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: User logout
 *     tags:
 *       - Auth
 *     responses:
 *       200:
 *         description: Logout successful
 */
export async function POST(req: Request) {
    const user = await getCurrentUser(req).catch(() => null);
    if (user) {
        await prisma.event.create({ data: { type: "LOGOUT", userId: user.id } }).catch(console.error);
    }

    const response = NextResponse.json({ message: "Logged out successfully" });

    // Clear the auth cookie
    response.cookies.set(AUTH_COOKIE, "", authCookieOptions(0));

    return response;
}
