import 'server-only';
import { NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { requireRole } from '@/lib/supabase/auth-verify';
import { dispatchDueNotifications } from '@/lib/notification-dispatch';

export const maxDuration = 60;

/** POST /api/admin/notifications/dispatch — send push for scheduled announcements that are due, now. */
export async function POST() {
  await requireRole('admin');
  try {
    return NextResponse.json(await dispatchDueNotifications(createServiceRoleClient()));
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'dispatch failed' }, { status: 500 });
  }
}
