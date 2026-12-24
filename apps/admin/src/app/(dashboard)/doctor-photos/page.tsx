import { requireRole } from '@/lib/supabase/auth-verify';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { PhotosManager, type PhotoRow } from '@/components/doctor-photos/PhotosManager';
import { COPY } from '@/components/doctor-photos/copy';
import { CHAMBER_PHOTO_BUCKET, CHAMBER_PHOTO_KIND_LABELS, isChamberPhotoKind, isSeedPhotoPath, seedPhotoUrl } from '@/lib/chamber-photos';

export const dynamic = 'force-dynamic';

const PER_PAGE = 50;
const SUBMISSIONS = 'doctor-photo-submissions';

export default async function DoctorPhotosPage(props: { searchParams: Promise<{ status?: string }> }) {
  const searchParams = await props.searchParams;
  await requireRole('admin');
  const supabase = createServiceRoleClient();
  const status = searchParams.status === 'decided' ? 'decided' : 'pending';

  const [{ count: pendingCount }, { count: decidedCount }] = await Promise.all([
    supabase.from('doctor_photo_submissions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('doctor_photo_submissions').select('id', { count: 'exact', head: true }).in('status', ['approved', 'rejected']),
  ]);

  let query = supabase.from('doctor_photo_submissions').select('*');
  query = status === 'pending' ? query.eq('status', 'pending') : query.in('status', ['approved', 'rejected']);
  const { data: subs, error } = await query.order('created_at', { ascending: status === 'pending' }).limit(PER_PAGE);
  if (error) {
    return (
      <div className="rounded-lg border border-emergency-200 bg-emergency-50 p-6 text-admin-body text-emergency-700">
        Could not load photos: {error.message}
      </div>
    );
  }

  const doctorIds = [...new Set((subs ?? []).map((s) => s.doctor_id))];
  const { data: doctors } = doctorIds.length
    ? await supabase.from('doctors').select('id, slug, name_translations, photo_url').in('id', doctorIds)
    : { data: [] as { id: string; slug: string; name_translations: unknown; photo_url: string | null }[] };
  const doctorById = new Map((doctors ?? []).map((d) => [d.id, d]));

  const emails = new Map<string, string>();
  const signed = new Map<string, string>();
  await Promise.all(
    (subs ?? []).map(async (s) => {
      const [{ data: u }, { data: url }] = await Promise.all([
        emails.has(s.user_id) ? Promise.resolve({ data: null }) : supabase.auth.admin.getUserById(s.user_id),
        supabase.storage.from(SUBMISSIONS).createSignedUrl(s.storage_path, 3600),
      ]);
      if (u?.user?.email) emails.set(s.user_id, u.user.email);
      if (url?.signedUrl) signed.set(s.id, url.signedUrl);
    }),
  );

  const rows: PhotoRow[] = (subs ?? []).map((s) => {
    const d = doctorById.get(s.doctor_id);
    const names = d?.name_translations as { en?: string; bn?: string } | null | undefined;
    return {
      id: s.id,
      status: s.status,
      createdAt: s.created_at,
      doctorName: names?.en || names?.bn || d?.slug || 'Unknown doctor',
      uploaderEmail: emails.get(s.user_id) ?? null,
      newUrl: signed.get(s.id) ?? null,
      currentUrl: d?.photo_url ?? null,
      note: s.decision_note,
    };
  });

  // Chamber photos waiting for a decision. A read error (migration not applied yet) hides the list.
  const { data: chamberSubs } = await supabase
    .from('chamber_photo_submissions').select('*').eq('status', 'pending').order('created_at').limit(PER_PAGE);
  const [chamberDoctors, chamberNames] = await Promise.all([
    supabase.from('doctors').select('id, slug, name_translations').in('id', (chamberSubs ?? []).map((s) => s.doctor_id)),
    supabase.from('chambers').select('id, chamber_name').in('id', (chamberSubs ?? []).map((s) => s.chamber_id)),
  ]);
  const chamberRows: PhotoRow[] = await Promise.all(
    (chamberSubs ?? []).map(async (s) => {
      const d = chamberDoctors.data?.find((x) => x.id === s.doctor_id);
      const names = d?.name_translations as { en?: string; bn?: string } | null | undefined;
      const [{ data: u }, { data: url }, { data: live }] = await Promise.all([
        supabase.auth.admin.getUserById(s.user_id),
        supabase.storage.from('chamber-photo-submissions').createSignedUrl(s.storage_path, 3600),
        supabase.from('chamber_photos').select('storage_path').eq('chamber_id', s.chamber_id).eq('kind', s.kind).maybeSingle(),
      ]);
      const kind = isChamberPhotoKind(s.kind) ? CHAMBER_PHOTO_KIND_LABELS[s.kind].title : s.kind;
      return {
        id: s.id,
        status: s.status,
        createdAt: s.created_at,
        doctorName: names?.en || names?.bn || d?.slug || 'Unknown doctor',
        chamberLabel: `${chamberNames.data?.find((c) => c.id === s.chamber_id)?.chamber_name ?? 'Chamber'} · ${kind}`,
        uploaderEmail: u?.user?.email ?? null,
        newUrl: url?.signedUrl ?? null,
        currentUrl: !live
          ? null
          : isSeedPhotoPath(live.storage_path)
            ? seedPhotoUrl(live.storage_path)
            : supabase.storage.from(CHAMBER_PHOTO_BUCKET).getPublicUrl(live.storage_path).data.publicUrl,
        note: s.decision_note,
      };
    }),
  );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-admin-h1 text-neutral-900">{COPY.title}</h1>
        <p className="mt-1 text-admin-body text-neutral-500">{COPY.subtitle}</p>
      </div>
      <PhotosManager rows={rows} status={status} counts={{ pending: pendingCount ?? 0, decided: decidedCount ?? 0 }} />
      {chamberRows.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-admin-h1 text-neutral-900">{COPY.chamberTitle} ({chamberRows.length})</h2>
          <PhotosManager rows={chamberRows} status="pending" counts={{}} endpoint="/api/admin/chamber-photo-submissions" showTabs={false} />
        </section>
      )}
    </div>
  );
}
