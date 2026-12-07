import 'server-only';
import { createHmac } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Rate-limit check against public.rate_limit_consume (#206).
 *
 * The database owns the allowlist of namespaces and their limits/windows;
 * callers only name a namespace and a subject. The call is signed with
 * RATE_LIMIT_SECRET (HMAC-SHA256 of "namespace|subject"), a secret shared
 * only with the database, so the RPC is useless when hit directly over REST.
 * Returns the same `{ data, error }` shape as supabase.rpc so existing
 * fail-open/fail-closed handling at each call site is unchanged. A missing
 * secret is reported as an error (never as "allowed").
 */
export type RateLimitNamespace =
  | 'analytics'
  | 'answer_submit_ip'
  | 'data_export'
  | 'data_report_ip'
  | 'donor_contact'
  | 'page_submission'
  | 'patient_lead_ip'
  | 'poll_vote_ip'
  | 'question_submit_ip'
  | 'question_upvote'
  | 'review_ip';

export async function consumeRateLimit(
  supabase: Pick<SupabaseClient, 'rpc'>,
  namespace: RateLimitNamespace,
  subject: string,
): Promise<{ data: boolean | null; error: { message: string } | null }> {
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret) return { data: null, error: { message: 'RATE_LIMIT_SECRET is not configured' } };
  const p_signature = createHmac('sha256', secret).update(`${namespace}|${subject}`).digest('hex');
  const { data, error } = await supabase.rpc('rate_limit_consume', {
    p_namespace: namespace,
    p_subject: subject,
    p_signature,
  });
  return { data: (data as boolean | null) ?? null, error: error ? { message: error.message } : null };
}
