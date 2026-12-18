import 'server-only';
import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { runDoctorNudges } from '@/lib/doctor-nudges';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const a = Buffer.from(request.headers.get('authorization') ?? '');
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * GET /api/cron/doctor-nudges?mode=nudge|digest — pushes doctors about patient requests that need a reply.
 *   mode=nudge   a request has waited 2+ hours (call about every 30 minutes)
 *   mode=digest  a morning summary of requests waiting (call once, around 08:00 IST)
 * Sends `Authorization: Bearer $CRON_SECRET`, like the other cron routes. Meant for an external
 * scheduler (Google Apps Script) because the free Vercel plan runs crons once a day. Safe to call
 * as often as you like: the database limits each request to one nudge and each doctor to one nudge
 * and one digest per day, and stays silent at night (nudges 08:00-21:00 IST, digest 06:00-12:00 IST).
 */
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: 'cron_not_configured' }, { status: 503 });
  if (!authorised(request)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const mode = new URL(request.url).searchParams.get('mode');
  if (mode !== 'nudge' && mode !== 'digest') {
    return NextResponse.json({ error: 'invalid_mode', allowed: ['nudge', 'digest'] }, { status: 400 });
  }
  try {
    const summary = await runDoctorNudges(createServiceRoleClient(), mode);
    return NextResponse.json(summary);
  } catch (err) {
    console.error('doctor nudges failed:', err);
    return NextResponse.json({ error: 'nudge_failed' }, { status: 500 });
  }
}
