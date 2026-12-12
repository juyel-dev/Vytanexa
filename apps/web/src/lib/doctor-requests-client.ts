import { createClient } from '@/lib/supabase/client';

/** Moves a request forward through the guarded database function. True only when the database accepted it. */
export async function updateLeadStatus(id: string, next: 'contacted' | 'completed'): Promise<boolean> {
  const { data, error } = await createClient().rpc('doctor_update_lead_status', { p_lead_id: id, p_next_status: next });
  return !error && data === true;
}
