import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@vytanexa/database';
import { regularHoursOn, type RegularHoursSlot, type SessionRow } from '../doctor-schedule.ts';

type Client = SupabaseClient<Database>;
type Row = Pick<SessionRow, 'chamber_id' | 'weekday' | 'start_min' | 'end_min' | 'effective_from' | 'effective_to'>;

/**
 * Public regular weekly sessions in effect today (IST). The database applies
 * the date window and public visibility; null means the read failed — callers
 * must then show no regular hours rather than a possibly stale cached copy.
 */
export async function getPublicRegularSessions(supabase: Client, doctorId: string): Promise<Row[] | null> {
  const { data, error } = await supabase.rpc('get_public_chamber_regular_sessions', { p_doctor_id: doctorId });
  if (error) {
    console.error('getPublicRegularSessions failed:', error.message);
    return null;
  }
  return (data ?? []) as Row[];
}

/** Replace each chamber's `schedule` with date-aware regular hours. Never reads the legacy cache. */
export function withRegularHours<C extends { id: string; schedule?: unknown }>(
  chambers: C[] | null | undefined,
  sessions: Row[] | null,
  todayKey: string,
): (C & { schedule: RegularHoursSlot[] })[] {
  if (!Array.isArray(chambers)) return [];
  return chambers.map((c) => ({ ...c, schedule: regularHoursOn(sessions ?? [], c.id, todayKey) }));
}
