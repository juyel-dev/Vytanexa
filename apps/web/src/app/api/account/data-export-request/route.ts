import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@vytanexa/i18n/server';
import { consumeRateLimit } from '@/lib/rate-limit';

/**
 * POST /api/account/data-export-request — VYTANEXA-BLUEPRINT.md § S18
 * "আমার ডেটা ডাউনলোড করুন".
 *
 * Honest scope: this only QUEUES a request (public.data_export_requests, one
 * pending request per account, via the `request_data_export` RPC). There is no
 * automated export job: the team prepares the file and sends it manually, so the
 * privacy policy promises a response window, not instant download.
 * (It used to log an analytics_events row; that table no longer accepts public
 * inserts, see #211.)
 */
export async function POST() {
  const tCommon = await getT('common');
  const t = await getT('validation');
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: tCommon('signIn') }, { status: 401 });
  }

  // Every tap used to insert another request row — an admin queue could be
  // flooded by one user. One request per 24h; repeats are acknowledged
  // (not an error) since the earlier request is still pending.
  const { data: allowed, error: rateLimitError } = await consumeRateLimit(supabase, 'data_export', `${user.id}`);
  if (rateLimitError) {
    console.error('rate limit check failed:', rateLimitError.message);
  } else if (!allowed) {
    return NextResponse.json({ success: true, alreadyRequested: true });
  }

  const { data: status, error } = await supabase.rpc('request_data_export');

  if (error || (status !== 'created' && status !== 'already_pending')) {
    console.error('data export request failed:', error?.message ?? status);
    return NextResponse.json({ error: t('account.exportRequestFailed') }, { status: 500 });
  }
  if (status === 'already_pending') return NextResponse.json({ success: true, alreadyRequested: true });

  return NextResponse.json({ success: true });
}
