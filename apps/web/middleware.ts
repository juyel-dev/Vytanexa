import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Supabase Auth Middleware — S22 Auth polish.
 * Refreshes the Supabase auth session cookie on every request so
 * Server Components reading `cookies()` (lib/supabase/server.ts) always
 * see a valid session. Without this, OTP / Google OAuth sessions would
 * appear to sign out after the initial access-token expiry.
 *
 * Pattern copied from Supabase SSR docs for Next.js App Router:
 * https://supabase.com/docs/guides/auth/server-side/nextjs
 */

export async function middleware(request: NextRequest) {
  // No first-run redirect here: deep links (shared doctor/hospital URLs) and crawlers must reach
  // their page. The welcome screen is only offered on the home page (see FirstRunGate).
  // Expose the pathname so server layouts can make mode-routing decisions per path
  // (the public doctor profile must stay reachable from Doctor Mode for previews).
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-vytanexa-pathname', request.nextUrl.pathname);
  let supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session if expired — `getUser()` is the recommended call
  // (validates JWT via Supabase Auth server, not just local parsing).
  // We intentionally ignore the return value; the side-effect is the
  // refreshed cookie written into supabaseResponse above.
  await supabase.auth.getUser();

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons/|brand/|manifest\\.webmanifest|sw\\.js|workbox-.*\\.js|swe-worker-.*\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
