import { NextResponse } from 'next/server';
import type { AuthUser } from '@/server/auth/session';
import { withAuth, type AuthMiddlewareOptions } from './with-auth';
import { withErrorHandler } from './errors';
import { RATE_LIMITS, withRateLimit } from './rate-limit';

type Params = Record<string, string>;

/**
 * Build a route handler that requires a signed-in user (optionally with a
 * specific role), applies a rate limit and turns thrown errors into responses.
 * The handler may return plain data or a NextResponse.
 */
export function authedRoute<P extends Params = Params>(
  limit: keyof typeof RATE_LIMITS,
  handler: (req: Request, user: AuthUser, params: P) => Promise<unknown>,
  options: Pick<AuthMiddlewareOptions, 'roles' | 'allowPending'> = {}
) {
  return async (req: Request, context: { params: Promise<P> }): Promise<NextResponse> => {
    const params = await context.params;
    return withAuth(
      req,
      (request, user) =>
        withRateLimit(request, RATE_LIMITS[limit], () => withErrorHandler(() => handler(request, user, params)), user.id),
      options
    );
  };
}

/** Parse a JSON body with a schema; ZodError becomes a 400 in the error handler. */
export async function parseBody<T>(req: Request, schema: { parse: (value: unknown) => T }): Promise<T> {
  return schema.parse(await req.json().catch(() => ({})));
}
