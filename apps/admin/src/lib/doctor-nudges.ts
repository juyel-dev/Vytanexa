import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@vytanexa/database';
import { sendAndRecordPush, type PushableNotification, type PushOutcome } from '@/lib/notification-dispatch';
import { PERSONAL_PUSH_BATCH, PERSONAL_PUSH_WINDOW_MS, parseNudgeMode, summariseNudgeOutcomes, type NudgeMode, type NudgeSummary } from '@/lib/doctor-nudges-core';

export type { NudgeMode, NudgeSummary };

type PushFn = (supabase: SupabaseClient<Database>, n: PushableNotification) => Promise<PushOutcome>;

/**
 * Runs one nudge round. The database decides WHO gets a notification (waiting-time, daily and
 * once-per-request limits, quiet hours, opt-out); this only pushes what it created. Pushing is
 * best-effort and never creates a second delivery path: it goes through sendAndRecordPush, so a
 * notification is pushed at most once.
 */
export async function runDoctorNudges(
  supabase: SupabaseClient<Database>,
  rawMode: string | null,
  push: PushFn = sendAndRecordPush
): Promise<NudgeSummary> {
  const mode = parseNudgeMode(rawMode);
  let data: PushableNotification[] | null;
  if (mode === 'personal') {
    // Notifications the database already created for one person (new request, answer approved,
    // request status changed...). They sit in the bell; this is what also pushes them to devices.
    const since = new Date(Date.now() - PERSONAL_PUSH_WINDOW_MS).toISOString();
    const res = await supabase
      .from('notifications')
      .select('id, type, title, body, target_url, target_user_id')
      .eq('type', 'personal')
      .eq('is_draft', false)
      .eq('is_active', true)
      .is('push_dispatched_at', null)
      .gt('created_at', since)
      .order('created_at')
      .limit(PERSONAL_PUSH_BATCH);
    if (res.error) throw new Error(`personal notifications read failed: ${res.error.message}`);
    data = res.data;
  } else {
    const res = await supabase.rpc('enqueue_doctor_nudges', { p_mode: mode });
    if (res.error) throw new Error(`enqueue_doctor_nudges failed: ${res.error.message}`);
    data = res.data?.map((r) => ({ id: r.notification_id, type: r.type, title: r.title, body: r.body, target_url: r.target_url, target_user_id: r.target_user_id })) ?? null;
  }

  const outcomes: PushOutcome[] = [];
  for (const row of data ?? []) {
    outcomes.push(await push(supabase, row));
  }
  return summariseNudgeOutcomes(mode, outcomes);
}
