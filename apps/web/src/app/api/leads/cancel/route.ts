import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const body = z.object({ lead_id: z.string().uuid() });

/** POST /api/leads/cancel — ownership and status are enforced inside the RPC. */
export async function POST(request: NextRequest) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });

  const { data, error } = await supabase.rpc('user_cancel_lead', { p_lead_id: parsed.data.lead_id });
  if (error) {
    console.error('user_cancel_lead failed:', error.code, error.message);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  return NextResponse.json({ ok: data === true }, { status: data === true ? 200 : 409 });
}
