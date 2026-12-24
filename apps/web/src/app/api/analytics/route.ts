import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getClientIp } from '@/lib/get-client-ip';
import type { Json } from '@vytanexa/database';
import { analyticsSchema } from '@/lib/validations/analytics';
import { consumeRateLimit } from '@/lib/rate-limit';
import { serverProof } from '@/lib/server-proof';

/**
 * POST /api/analytics — VYTANEXA-BLUEPRINT.md § S07 "Analytics Events",
 * generic across every screen (search, shares, ad clicks, etc.).
 * Writes to `analytics_events` (DATABASE-SCHEMA.md § 5.5) through the
 * server-proof-gated RPC `record_analytics_event` (#211): the table has no
 * public INSERT any more, and the database re-validates the event type
 * allowlist and metadata size.
 *
 * Deliberately fire-and-forget from the client's perspective: analytics
 * failures must never surface as user-facing errors, so this handler
 * always returns 204 even on a logged server-side failure.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = analyticsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'event_type is required' }, { status: 400 });
    }
    const { event_type, entity_type, entity_id, location_id, metadata } = parsed.data;

    // Metadata size cap — analytics is fire-and-forget from the client's
    // perspective, but an uncapped JSONB column is a cheap abuse vector
    // (a script posting MBs per event). 2KB covers every legitimate
    // event this app sends (search query, poll id, ad id + labels).
    if (metadata && JSON.stringify(metadata).length > 2048) {
      return NextResponse.json({ error: 'metadata too large' }, { status: 400 });
    }

    const supabase = await createClient();
    const ip = getClientIp(request);

    const { data: allowed, error: rateLimitError } = await consumeRateLimit(supabase, 'analytics', `${ip}`);

    if (rateLimitError) {
      // Analytics is fire-and-forget: drop the event if the limiter is
      // unavailable. Never proceed with an unbounded write.
      console.error('rate limit check failed; analytics event dropped:', rateLimitError.message);
      return new NextResponse(null, { status: 204 });
    }
    if (!allowed) {
      // Still 204, not 429 — analytics must never surface as a
      // user-facing error; we just silently drop the excess.
      return new NextResponse(null, { status: 204 });
    }
    // The function has no parameter defaults: send null, never undefined.
    // An undefined key is dropped from the request and the call is not found.
    const { error } = await supabase.rpc('record_analytics_event', {
      p_event_type: event_type,
      p_entity_type: entity_type ?? null,
      p_entity_id: entity_id ?? null,
      p_location_id: location_id ?? null,
      p_metadata: (metadata ?? {}) as unknown as Json,
      p_device_type: request.headers.get('user-agent')?.includes('Mobile') ? 'mobile' : 'desktop',
      ...serverProof('analytics'),
    });

    if (error) {
      console.error('analytics insert failed:', error.message);
    }
  } catch (err) {
    console.error('analytics route error:', err);
  }

  // Always 204 — see fire-and-forget rationale above.
  return new NextResponse(null, { status: 204 });
}
