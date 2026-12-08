import 'server-only';
import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

export const dynamic = 'force-dynamic';

function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const a = Buffer.from(request.headers.get('authorization') ?? '');
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * GET /api/cron/prune-rate-limits — daily Vercel Cron. Deletes expired
 * rate_limit_events in batches (per-namespace windows, see
 * public.admin_prune_rate_limit_events) and returns the counts, which are
 * also recorded in private.rate_limit_cleanup_runs (#206).
 * Loops a few batches per run so a backlog drains without a long request.
 */
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: 'cron_not_configured' }, { status: 503 });
  if (!authorised(request)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const db = createServiceRoleClient();
  let deleted = 0;
  let remaining = 0;
  for (let i = 0; i < 5; i++) {
    const { data, error } = await db.rpc('admin_prune_rate_limit_events', { p_batch: 10000 });
    if (error) return NextResponse.json({ error: 'prune_failed', message: error.message }, { status: 500 });
    const r = data as { deleted?: number; expired_remaining?: number } | null;
    deleted += r?.deleted ?? 0;
    remaining = r?.expired_remaining ?? 0;
    if (remaining === 0) break;
  }
  // Same daily housekeeping pass for the other high-volume public tables (#211).
  const { data: other, error: otherError } = await db.rpc('admin_prune_high_volume_tables', { p_batch: 10000 });
  if (otherError) console.error('high-volume prune failed:', otherError.message);
  return NextResponse.json({ ok: true, deleted, expired_remaining: remaining, other: other ?? null });
}
