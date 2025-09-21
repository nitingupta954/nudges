/**
 * Authentication Middleware
 * Handles JWT validation, user extraction, and role-based access control
 */

import { NextResponse } from 'next/server';
import { AUTH_COOKIE, authCookieOptions, getCurrentUser, type AuthUser } from '@/server/auth/session';
import { runWithAIUser } from '@/server/modules/ai/ai.context';
import { ApiError, formatErrorResponse } from './errors';

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export interface AuthMiddlewareOptions {
  /** Roles allowed to access the endpoint */
  roles?: ('ADMIN' | 'RECRUITER' | 'MEMBER')[];
  /** Whether to allow unauthenticated access (optional auth) */
  optional?: boolean;
  /** Also allow people who are still waiting to join their company */
  allowPending?: boolean;
}

/**
 * Extract and validate authentication from request
 */
export const extractAuth = getCurrentUser;

/**
 * Require authentication middleware
 * Use this wrapper to protect API routes
 */
export async function withAuth<T>(
  req: Request,
  handler: (req: Request, user: AuthUser) => Promise<T>,
  options: AuthMiddlewareOptions = {}
): Promise<NextResponse | T> {
  try {
    const user = await extractAuth(req);

    if (!user && !options.optional) {
      throw new ApiError('Authentication required', 401, 'UNAUTHORIZED');
    }

    // Check role-based access
    if (user && options.roles && options.roles.length > 0) {
      if (!options.roles.some((role) => role === user.role)) {
        throw new ApiError(
          'Insufficient permissions',
          403,
          'FORBIDDEN'
        );
      }
    }

    if (user && !user.approved && !options.allowPending) {
      throw new ApiError('Your account is waiting for approval', 403, 'NOT_APPROVED');
    }

    // If optional auth and no user, pass null
    if (options.optional && !user) {
      return await handler(req, null as unknown as AuthUser);
    }

    // AI calls made while handling this request are billed to this user's budget
    return await runWithAIUser(user!.id, () => handler(req, user!));
  } catch (error) {
    const { response: body, status } = formatErrorResponse(error);
    const response = NextResponse.json(body, { status });
    if (status === 401) {
      // Drop a stale cookie so the browser stops being treated as signed in
      response.cookies.set(AUTH_COOKIE, '', authCookieOptions(0));
    }
    return response;
  }
}

/**
 * Require specific roles
 */
export function requireRoles(...roles: ('ADMIN' | 'RECRUITER' | 'MEMBER')[]) {
  return (user: AuthUser): boolean => {
    return roles.some((role) => role === user.role);
  };
}

/**
 * Check if user owns the resource
 */
export function requireOwnership(userId: string, resourceOwnerId: string): boolean {
  return userId === resourceOwnerId;
}

/**
 * Check if user is admin or owns the resource
 */
export function requireAdminOrOwnership(
  user: AuthUser,
  resourceOwnerId: string
): boolean {
  return user.role === 'ADMIN' || user.id === resourceOwnerId;
}
