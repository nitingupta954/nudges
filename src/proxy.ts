import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken } from '@/server/auth/jwt';

/**
 * Route protection proxy
 * Ensures users can only access dashboards matching their role
 */

/** Pages that signed-in users are sent away from, to their dashboard. */
const GUEST_ONLY = ['/', '/login', '/signup', '/landing'];
/** Pages anyone may open. */
const PUBLIC_PAGES = [...GUEST_ONLY, '/design-preview'];
/**
 * API routes that don't need a session here. Cron routes check CRON_SECRET
 * themselves; every other route also verifies the user against the database.
 */
const PUBLIC_API = ['/api/auth/', '/api/cron/', '/api/docs'];

function homeFor(role: string): string {
  if (role === 'ADMIN') return '/dashboard/admin';
  if (role === 'RECRUITER') return '/dashboard/recruiter';
  return '/dashboard/member';
}

function canOpen(pathname: string, role: string): boolean {
  if (pathname.startsWith('/dashboard/admin')) return role === 'ADMIN';
  if (pathname.startsWith('/dashboard/recruiter')) return role === 'RECRUITER' || role === 'ADMIN';
  if (pathname.startsWith('/dashboard/member')) return role === 'MEMBER';
  return true;
}

function readToken(request: NextRequest): string | null {
  const header = request.headers.get('authorization');
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return request.cookies.get('auth_token')?.value ?? null;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith('/api');
  const token = readToken(request);
  const payload = token ? await verifyToken(token) : null;

  if (isApi) {
    if (payload || PUBLIC_API.some((path) => pathname.startsWith(path))) return NextResponse.next();
    return NextResponse.json({ error: 'Authentication required', code: 'UNAUTHORIZED' }, { status: 401 });
  }

  if (!payload) {
    if (PUBLIC_PAGES.includes(pathname)) return NextResponse.next();
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  if (GUEST_ONLY.includes(pathname) || pathname === '/dashboard' || !canOpen(pathname, payload.role)) {
    return NextResponse.redirect(new URL(homeFor(payload.role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Everything except Next.js internals and files from /public (which have an extension)
  matcher: ['/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)', '/api/:path*'],
};
