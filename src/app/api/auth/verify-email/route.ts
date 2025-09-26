import { NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from "@/server/http/rate-limit";
import { confirmEmail } from "@/server/modules/companies/membership.service";

/** Opened from the confirmation email, so it answers with a page rather than JSON. */
export async function GET(req: Request) {
  const limit = checkRateLimit(req, RATE_LIMITS.AUTH);
  if (!limit.allowed) return rateLimitResponse(limit.resetAt, limit.limit);
  const confirmed = await confirmEmail(new URL(req.url).searchParams.get("token") ?? "");
  // A relative address, because behind a proxy req.url can name an internal host
  return new NextResponse(null, { status: 303, headers: { Location: `/login?email=${confirmed ? "confirmed" : "expired"}` } });
}
