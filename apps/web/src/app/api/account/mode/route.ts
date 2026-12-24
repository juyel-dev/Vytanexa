import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getIsDoctor } from '@/lib/queries/doctor-portal';
import { ACTIVE_MODE_COOKIE, modeCookieValue, type AppMode } from '@/lib/doctor-mode';

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export async function POST(request: Request) {
  let mode: unknown;
  try {
    const body = (await request.json()) as { mode?: unknown };
    mode = body?.mode;
  } catch {
    return NextResponse.json({ error: 'invalid_mode' }, { status: 400 });
  }

  if (mode !== 'user' && mode !== 'doctor') {
    return NextResponse.json({ error: 'invalid_mode' }, { status: 400 });
  }

  const supabase = await createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) {
    return NextResponse.json({ error: 'not_authenticated' }, { status: 401 });
  }

  if (mode === 'doctor' && !(await getIsDoctor(supabase))) {
    return NextResponse.json({ error: 'doctor_access_required' }, { status: 403 });
  }

  const appMode = mode as AppMode;
  const response = NextResponse.json({ success: true, mode: appMode });
  response.cookies.set(ACTIVE_MODE_COOKIE, modeCookieValue(currentUser.authUser.id, appMode), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: COOKIE_MAX_AGE,
  });
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
