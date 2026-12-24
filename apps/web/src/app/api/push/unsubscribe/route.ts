import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

/** POST /api/push/unsubscribe — forget this device (user turned alerts off). */
const schema = z.object({
  endpoint: z.string().url().max(2048),
  // Proof the caller holds this device's subscription (its auth secret).
  auth: z.string().min(8).max(128).optional(),
});

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_endpoint' }, { status: 400 });

  const supabase = await createClient();
  const { endpoint, auth } = parsed.data;
  const { error } = auth
    ? await supabase.rpc('unregister_push_subscription', { p_endpoint: endpoint, p_auth: auth })
    : await supabase.rpc('unregister_push_subscription', { p_endpoint: endpoint });
  if (error) {
    console.error('unregister_push_subscription failed:', error.message);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
