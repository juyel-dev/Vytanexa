import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ACTIVE_MODE_COOKIE } from '@/lib/doctor-mode';

/**
 * POST /api/auth/signout — VYTANEXA-BLUEPRINT.md § S16 "Sign Out
 * Confirmation". Server-side sign-out (via the cookie-aware server
 * client) rather than calling `supabase.auth.signOut()` from the
 * browser — keeps the browser Supabase client bundle out of
 * `MorePageClient`, same bundle-size lesson learned building S12's
 * `/emergency` page (see that page's own comments for the full
 * story). A plain `fetch()` POST is all the client needs.
 */
export async function POST() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  // Don't report success when sign-out failed: the client closes its
  // dialog and shows the guest state, leaving someone on a shared phone
  // believing they're signed out while the session is still live.
  if (error) {
    console.error('signout failed:', error.message);
    return NextResponse.json({ error: 'signout_failed' }, { status: 500 });
  }
  const response = NextResponse.json({ success: true });
  response.cookies.set(ACTIVE_MODE_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
