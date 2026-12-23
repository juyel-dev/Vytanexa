import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@vytanexa/database';
import { parseOutcome, parseWeeklySummary, type Outcome, type WeeklySummary } from '../lead-outcome';

type Client = SupabaseClient<Database>;

/** The signed-in user's own doctor profile summary (works while hidden or unverified), or null. */
export async function getMyDoctorHome(supabase: Client) {
  const { data, error } = await supabase.rpc('get_my_doctor_home');
  if (error) throw new Error(`getMyDoctorHome failed: ${error.message}`);
  return data?.[0] ?? null;
}

/** The signed-in user's open claim, if any (RLS limits the table to their own rows). */
export async function getMyOpenClaim(supabase: Client, userId: string) {
  const { data, error } = await supabase
    .from('doctor_claims')
    .select('id, doctor_id, created_at')
    .eq('user_id', userId)
    .eq('status', 'pending')
    .maybeSingle();
  if (error) throw new Error(`getMyOpenClaim failed: ${error.message}`);
  if (!data) return null;
  // The doctor row is only readable when the profile is public; a missing name is fine.
  const { data: doctor } = await supabase.from('doctors').select('name_translations').eq('id', data.doctor_id).maybeSingle();
  return { ...data, doctorNames: (doctor?.name_translations ?? null) as Database['public']['Tables']['doctors']['Row']['name_translations'] | null };
}

/** The signed-in user's open "name not listed" request, if any. */
export async function getMyOpenListing(supabase: Client, userId: string) {
  const { data, error } = await supabase
    .from('doctor_listing_requests')
    .select('id, full_name, created_at')
    .eq('user_id', userId)
    .eq('status', 'pending')
    .maybeSingle();
  if (error) throw new Error(`getMyOpenListing failed: ${error.message}`);
  return data;
}

/** A public doctor by slug, only the fields the claim page shows. */
export async function getDoctorForClaim(supabase: Client, slug: string) {
  const { data } = await supabase.from('doctors').select('id, slug, name_translations').eq('slug', slug).maybeSingle();
  return data;
}

/** True when the signed-in user manages a doctor profile (the same check the More page uses). */
export async function getIsDoctor(supabase: Client): Promise<boolean> {
  const { data, error } = await supabase.rpc('get_my_doctor_account');
  if (error) return false;
  return Array.isArray(data) ? data.length > 0 : Boolean(data);
}


export type DoctorLead = Pick<
  Database['public']['Tables']['leads']['Row'],
  'id' | 'chamber_id' | 'patient_name' | 'patient_phone' | 'preferred_time' | 'preferred_date' | 'message' | 'status' | 'created_at'
>;

/**
 * Latest patient contact requests for the given doctor profile.
 * The profile ID comes from get_my_doctor_home(); RLS independently checks
 * ownership of every returned lead row.
 */
export async function getMyDoctorLeads(supabase: Client, doctorId: string): Promise<DoctorLead[]> {
  const { data, error } = await supabase
    .from('leads')
    .select('id, chamber_id, patient_name, patient_phone, preferred_time, preferred_date, message, status, created_at')
    .eq('doctor_id', doctorId)
    .neq('status', 'spam')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) throw new Error('getMyDoctorLeads failed: ' + error.message);
  return (data ?? []) as DoctorLead[];
}

/** One of the signed-in doctor's own requests (RLS and the doctor filter both apply). Spam is never returned. */
export async function getMyDoctorLead(supabase: Client, doctorId: string, leadId: string): Promise<DoctorLead | null> {
  const { data, error } = await supabase
    .from('leads')
    .select('id, chamber_id, patient_name, patient_phone, preferred_time, preferred_date, message, status, created_at')
    .eq('id', leadId)
    .eq('doctor_id', doctorId)
    .neq('status', 'spam')
    .maybeSingle();
  if (error) throw new Error('getMyDoctorLead failed: ' + error.message);
  return (data ?? null) as DoctorLead | null;
}

export type DoctorHomeStats = {
  newCount: number;
  oldestNewAt: string | null;
  totalRequests: number;
  ratingAvg: number | null;
  ratingCount: number;
};

/**
 * Real numbers for Doctor Home. Requests are counted the same way as the inbox (spam excluded),
 * and RLS limits every row to the signed-in owner. Ratings are only readable while the profile is public.
 */
export async function getDoctorHomeStats(supabase: Client, doctorId: string, publicVisible: boolean): Promise<DoctorHomeStats> {
  const [fresh, total, rating] = await Promise.all([
    supabase
      .from('leads')
      .select('created_at', { count: 'exact' })
      .eq('doctor_id', doctorId)
      .eq('status', 'new')
      .order('created_at', { ascending: true })
      .limit(1),
    supabase.from('leads').select('id', { count: 'exact', head: true }).eq('doctor_id', doctorId).neq('status', 'spam'),
    publicVisible
      ? supabase.from('doctors').select('rating_avg, rating_count').eq('id', doctorId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (fresh.error) throw new Error('getDoctorHomeStats failed: ' + fresh.error.message);
  if (total.error) throw new Error('getDoctorHomeStats failed: ' + total.error.message);
  if (rating.error) throw new Error('getDoctorHomeStats failed: ' + rating.error.message);

  return {
    newCount: fresh.count ?? 0,
    oldestNewAt: fresh.data?.[0]?.created_at ?? null,
    totalRequests: total.count ?? 0,
    ratingAvg: rating.data?.rating_avg == null ? null : Number(rating.data.rating_avg),
    ratingCount: rating.data?.rating_count ?? 0,
  };
}

/**
 * The signed-in doctor's weekly sessions plus date exceptions in a window.
 * The sessions table has a public-read policy, so the doctor filter is required:
 * without it a doctor would receive every other doctor's sessions too.
 */
export async function getMyScheduleData(supabase: Client, doctorId: string, fromKey: string, toKey: string) {
  // Exceptions come from an owner-only RPC: the note column is not readable through the table.
  const [sessions, exceptions] = await Promise.all([
    supabase
      .from('chamber_sessions')
      .select('id, chamber_id, weekday, start_min, end_min, effective_from, effective_to')
      .eq('doctor_id', doctorId)
      .eq('is_active', true),
    supabase.rpc('get_my_schedule_exceptions', { p_from: fromKey, p_to: toKey }),
  ]);
  if (sessions.error) throw new Error('getMyScheduleData sessions failed: ' + sessions.error.message);
  if (exceptions.error) throw new Error('getMyScheduleData exceptions failed: ' + exceptions.error.message);
  return { sessions: sessions.data ?? [], exceptions: exceptions.data ?? [] };
}

/** The signed-in doctor's active weekly sessions. Filtered by doctor_id for the same reason as getMyScheduleData. */
export async function getMyWeeklySessions(supabase: Client, doctorId: string) {
  const { data, error } = await supabase
    .from('chamber_sessions')
    .select('id, chamber_id, weekday, start_min, end_min, effective_from, effective_to')
    .eq('doctor_id', doctorId)
    .eq('is_active', true);
  if (error) throw new Error('getMyWeeklySessions failed: ' + error.message);
  return data ?? [];
}

/** The signed-in doctor's recorded outcome for one request. RLS limits rows to the owner. */
export async function getMyLeadOutcome(supabase: Client, leadId: string): Promise<Outcome | null> {
  const { data } = await supabase.from('lead_outcomes').select('outcome').eq('lead_id', leadId).maybeSingle();
  return parseOutcome((data as { outcome?: string } | null)?.outcome);
}

/** Last seven IST days for the signed-in doctor, from one database call. Null when the call fails. */
export async function getMyWeeklySummary(supabase: Client): Promise<WeeklySummary | null> {
  const { data, error } = await supabase.rpc('get_my_weekly_summary');
  if (error) return null;
  return parseWeeklySummary(((data ?? []) as unknown[])[0] as Parameters<typeof parseWeeklySummary>[0]);
}
