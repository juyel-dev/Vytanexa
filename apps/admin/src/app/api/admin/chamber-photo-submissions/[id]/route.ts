import 'server-only';
import { NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { requireRoleApi } from '@/lib/supabase/auth-verify';
import { writeAudit } from '@/lib/audit';
import { buildChamberPhotoPath, CHAMBER_PHOTO_BUCKET, isSeedPhotoPath, isUuid } from '@/lib/chamber-photos';
import { parsePhotoDecision, photoErrorFor } from '@/lib/doctor-photos';

export const dynamic = 'force-dynamic';

const SUBMISSIONS = 'chamber-photo-submissions';

/**
 * POST /api/admin/chamber-photo-submissions/:id — body { decision: 'approve' | 'reject', note? }.
 * Approve copies the file to the public bucket, then the DB function publishes it. Gate: admin. Audited.
 */
export async function POST(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const guard = await requireRoleApi('admin');
  if ('error' in guard) return guard.error;
  if (!isUuid(params.id)) return NextResponse.json({ error: 'Invalid photo id' }, { status: 400 });
  const input = parsePhotoDecision(await request.json().catch(() => null));
  if ('error' in input) return NextResponse.json({ error: input.error }, { status: 400 });

  const supabase = createServiceRoleClient();
  const { data: before } = await supabase.from('chamber_photo_submissions').select('*').eq('id', params.id).maybeSingle();
  if (!before) return NextResponse.json({ error: 'Photo not found' }, { status: 404 });
  if (before.status !== 'pending') return NextResponse.json({ error: 'This photo was already decided' }, { status: 409 });

  if (input.decision === 'approve') {
    const dest = buildChamberPhotoPath(before.doctor_id, before.chamber_id, before.id);
    const copy = await supabase.storage.from(SUBMISSIONS).copy(before.storage_path, dest, { destinationBucket: CHAMBER_PHOTO_BUCKET });
    if (copy.error && !/exist|duplicate/i.test(copy.error.message)) {
      console.error('chamber photo copy failed', copy.error.message);
      return NextResponse.json({ error: 'Could not publish the photo file' }, { status: 502 });
    }
  }

  const { data: replaced, error } = await supabase.rpc('admin_decide_chamber_photo', {
    p_id: params.id,
    p_decision: input.decision,
    p_admin_id: guard.session.id,
    p_note: input.note ?? undefined,
  });
  if (error) {
    const known = photoErrorFor(error.message);
    if (known) return NextResponse.json({ error: known.message }, { status: known.status });
    console.error('admin_decide_chamber_photo failed', error.message);
    return NextResponse.json({ error: 'Could not save the decision' }, { status: 500 });
  }
  if (replaced && !isSeedPhotoPath(replaced)) {
    const removed = await supabase.storage.from(CHAMBER_PHOTO_BUCKET).remove([replaced]);
    if (removed.error) console.error('old chamber photo remove failed', removed.error.message);
  }

  await writeAudit(supabase, guard.session.id, 'update', 'chamber_photo_submission', params.id, {
    before,
    after: { decision: input.decision, note: input.note },
  });
  return NextResponse.json({ ok: true });
}
