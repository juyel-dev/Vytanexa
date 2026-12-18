import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@vytanexa/database';
import { sendAndRecordPush, type PushableNotification, type PushOutcome } from '@/lib/notification-dispatch';
import { parseNudgeMode, summariseNudgeOutcomes, type NudgeMode, type NudgeSummary } from '@/lib/doctor-nudges-core';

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
  const { data, error } = await supabase.rpc('enqueue_doctor_nudges', { p_mode: mode });
  if (error) throw new Error(`enqueue_doctor_nudges failed: ${error.message}`);

  const outcomes: PushOutcome[] = [];
  for (const row of data ?? []) {
    outcomes.push(
      await push(supabase, {
        id: row.notification_id,
        type: row.type,
        title: row.title,
        body: row.body,
        target_url: row.target_url,
        target_user_id: row.target_user_id,
      })
    );
  }
  return summariseNudgeOutcomes(mode, outcomes);
}
