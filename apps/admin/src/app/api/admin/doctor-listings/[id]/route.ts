import 'server-only';
import { NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { requireRoleApi } from '@/lib/supabase/auth-verify';
import { writeAudit } from '@/lib/audit';
import { isUuid } from '@/lib/chamber-photos';
import { listingErrorFor, parseListingDecision } from '@/lib/doctor-listings';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/doctor-listings/:id — body { decision: 'approve' | 'reject', doctorSlug?, note? }.
 * Approve links the requester to an existing profile (created first with the doctor tools) that has
 * no owner. Gate: admin. Audited.
 */
export async function POST(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const guard = await requireRoleApi('admin');
  if ('error' in guard) return guard.error;
  if (!isUuid(params.id)) return NextResponse.json({ error: 'Invalid request id' }, { status: 400 });

  const input = parseListingDecision(await request.json().catch(() => null));
  if ('error' in input) return NextResponse.json({ error: input.error }, { status: 400 });

  const supabase = createServiceRoleClient();
  const { data: before } = await supabase.from('doctor_listing_requests').select('*').eq('id', params.id).maybeSingle();
  if (!before) return NextResponse.json({ error: 'Request not found' }, { status: 404 });

  let doctorId: string | undefined;
  if (input.decision === 'approve') {
    const { data: doctor } = await supabase.from('doctors').select('id').eq('slug', input.doctorSlug!).is('deleted_at', null).maybeSingle();
    if (!doctor) return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    doctorId = doctor.id;
  }

  const { data: outcome, error } = await supabase.rpc('admin_decide_doctor_listing', {
    p_id: params.id,
    p_decision: input.decision,
    p_admin_id: guard.session.id,
    p_doctor_id: doctorId,
    p_note: input.note ?? undefined,
  });
  if (error) {
    const known = listingErrorFor(error.message);
    if (known) return NextResponse.json({ error: known.message }, { status: known.status });
    console.error('admin_decide_doctor_listing failed', error.message);
    return NextResponse.json({ error: 'Could not save the decision' }, { status: 500 });
  }

  await writeAudit(supabase, guard.session.id, 'update', 'doctor_listing_request', params.id, {
    before,
    after: { decision: input.decision, doctor_id: doctorId ?? null, note: input.note },
  });
  return NextResponse.json({ outcome });
}
