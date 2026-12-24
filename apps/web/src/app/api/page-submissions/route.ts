import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getClientIp } from '@/lib/get-client-ip';
import type { Json } from '@vytanexa/database';
import { pageSubmissionSchema } from '@/lib/validations/page-submissions';
import { getT } from '@vytanexa/i18n/server';
import { consumeRateLimit } from '@/lib/rate-limit';
import { serverProof } from '@/lib/server-proof';

/**
 * POST /api/page-submissions — VYTANEXA-BLUEPRINT.md § S19
 * `report_form` block: "submissions land in a generic
 * page_submissions table." Write-only from the app's perspective: the
 * table has no public INSERT or SELECT (#211); rows are created only by
 * the server-proof-gated RPC `submit_page_form`, which re-checks that the
 * page is published and the block is a report_form.
 */
export async function POST(request: NextRequest) {
  const t = await getT('validation');
  // Malformed JSON used to throw -> unhandled 500.
  const body = await request.json().catch(() => null);
  const parsed = pageSubmissionSchema(t).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? t('generic.validationFailed') }, { status: 400 });
  }
  const { page_id, block_index, submission_data, submitter_phone } = parsed.data;

  const supabase = await createClient();
  const ip = getClientIp(request);

  // Global per-IP key (no page_id) — a per-page key lets a script
  // bypass the limit by cycling through many pages.
  const { data: allowed, error: rateLimitError } = await consumeRateLimit(supabase, 'page_submission', `${ip}`);

  if (rateLimitError) {
    console.error('rate limit check failed:', rateLimitError.message);
    return NextResponse.json({ error: t('pageSubmissions.submitFailed') }, { status: 503 });
  }
  if (!allowed) {
    return NextResponse.json({ error: t('generic.rateLimited') }, {
      status: 429,
    });
  }

  const { error } = await supabase.rpc('submit_page_form', {
    p_page_id: page_id,
    p_block_index: block_index,
    p_data: submission_data as unknown as Json,
    p_phone: submitter_phone?.trim() || null,
    ...serverProof('page_form'),
  });

  if (error) {
    console.error('page_submissions insert failed:', error.message);
    return NextResponse.json({ error: t('pageSubmissions.submitFailed') }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
