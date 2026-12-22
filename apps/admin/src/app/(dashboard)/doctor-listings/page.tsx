import { requireRole } from '@/lib/supabase/auth-verify';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { ListingsManager, type ListingRow } from '@/components/doctor-listings/ListingsManager';
import { COPY } from '@/components/doctor-listings/copy';

export const dynamic = 'force-dynamic';

const PER_PAGE = 50;
const DECIDED = ['approved', 'rejected', 'withdrawn'];

export default async function DoctorListingsPage(props: { searchParams: Promise<{ status?: string }> }) {
  const searchParams = await props.searchParams;
  await requireRole('admin');
  const supabase = createServiceRoleClient();
  const status = searchParams.status === 'decided' ? 'decided' : 'pending';

  const [{ count: pendingCount }, { count: decidedCount }] = await Promise.all([
    supabase.from('doctor_listing_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('doctor_listing_requests').select('id', { count: 'exact', head: true }).in('status', DECIDED),
  ]);

  let query = supabase.from('doctor_listing_requests').select('*');
  query = status === 'pending' ? query.eq('status', 'pending') : query.in('status', DECIDED);
  const { data: reqs, error } = await query.order('created_at', { ascending: status === 'pending' }).limit(PER_PAGE);
  if (error) {
    return (
      <div className="rounded-lg border border-emergency-200 bg-emergency-50 p-6 text-admin-body text-emergency-700">
        Could not load requests: {error.message}
      </div>
    );
  }

  const emails = new Map<string, string>();
  await Promise.all(
    [...new Set((reqs ?? []).map((r) => r.user_id))].map(async (uid) => {
      const { data } = await supabase.auth.admin.getUserById(uid);
      if (data?.user?.email) emails.set(uid, data.user.email);
    }),
  );

  const rows: ListingRow[] = (reqs ?? []).map((r) => ({
    id: r.id,
    status: r.status,
    createdAt: r.created_at,
    fullName: r.full_name,
    registrationNo: r.registration_no,
    council: r.registration_council,
    specialty: r.specialty,
    phone: r.phone,
    place: r.place,
    note: r.note,
    decisionNote: r.decision_note,
    requesterEmail: emails.get(r.user_id) ?? null,
  }));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-admin-h1 text-neutral-900">{COPY.title}</h1>
        <p className="mt-1 text-admin-body text-neutral-500">{COPY.subtitle}</p>
      </div>
      <ListingsManager rows={rows} status={status} counts={{ pending: pendingCount ?? 0, decided: decidedCount ?? 0 }} />
    </div>
  );
}
