import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@vytanexa/database';

export type PublicEffectiveScheduleRow = {
  doctor_id: string;
  on_date: string;
  chamber_id: string;
  chamber_name: string;
  start_min: number;
  end_min: number;
  source: 'weekly' | 'added' | 'changed' | 'cancelled' | 'moved';
  is_available: boolean;
  related_chamber_name: string | null;
  related_start_min: number | null;
  related_end_min: number | null;
};

/**
 * The shared patient-facing schedule read. The database function runs as the
 * caller and applies the same RLS visibility rules as public doctor/chamber
 * reads. A null result means the resolver could not be reached; an empty array
 * means the doctor has no public visits in the requested window.
 */
export async function getPublicDoctorEffectiveSchedule(
  supabase: SupabaseClient<Database>,
  doctorIds: string[],
  fromKey: string,
  toKey: string
): Promise<PublicEffectiveScheduleRow[] | null> {
  if (doctorIds.length === 0) return [];
  const { data, error } = await supabase.rpc('get_public_doctor_effective_schedule', {
    p_doctor_ids: doctorIds,
    p_from: fromKey,
    p_to: toKey,
  });

  if (error) {
    console.error('getPublicDoctorEffectiveSchedule failed:', error.message);
    return null;
  }
  return (data ?? []) as PublicEffectiveScheduleRow[];
}
