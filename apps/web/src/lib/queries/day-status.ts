import type { SupabaseClient } from '@supabase/supabase-js';
import { parseDayStatus, type DayStatus } from '../day-status';

/** The signed-in doctor's own status for today (IST). RLS limits this to their row. */
export async function getMyDayStatus(supabase: SupabaseClient, doctorId: string, todayKey: string): Promise<DayStatus> {
  const { data } = await supabase
    .from('doctor_day_status')
    .select('kind, late_minutes')
    .eq('doctor_id', doctorId)
    .eq('on_date', todayKey)
    .maybeSingle();
  return parseDayStatus(data as { kind: string; late_minutes: number | null } | null);
}

/** Today's "running late" minutes for a set of public doctors. Doctors who are on time are absent. */
export async function getPublicLateMinutes(supabase: SupabaseClient, doctorIds: string[], todayKey: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (doctorIds.length === 0) return out;
  const { data } = await supabase
    .from('doctor_day_status')
    .select('doctor_id, kind, late_minutes')
    .in('doctor_id', doctorIds)
    .eq('on_date', todayKey)
    .eq('kind', 'late');
  for (const row of (data ?? []) as { doctor_id: string; kind: string; late_minutes: number | null }[]) {
    const s = parseDayStatus(row);
    if (s?.kind === 'late') out.set(row.doctor_id, s.minutes);
  }
  return out;
}
