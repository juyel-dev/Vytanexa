import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { requireReadCount, requireReadData } from '@/lib/admin-read';
import { requireAdmin } from '@/lib/supabase/auth-verify';
import { getAdminAttentionCounts } from '@/lib/moderation-counts';
import { AttentionCards } from '@/components/dashboard/AttentionCards';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { SummaryCards } from '@/components/dashboard/SummaryCards';

export default async function DashboardPage() {
  const session = await requireAdmin();
  const supabase = createServiceRoleClient();

  const [attentionCounts, doctorsRes, hospitalsRes, auditRes] = await Promise.all([
    getAdminAttentionCounts(),
    supabase.from('doctors').select('id', { count: 'exact', head: true }),
    supabase.from('hospitals').select('id', { count: 'exact', head: true }),
    supabase.from('audit_logs')
      .select('action, entity_type, entity_id, created_at, admin_id, admin_users(name)')
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  const pending = {
    doctorClaims: attentionCounts['/doctor-claims'] ?? null,
    profileChanges: attentionCounts['/doctor-reviews'] ?? null,
    photos: attentionCounts['/doctor-photos'] ?? null,
    listings: attentionCounts['/doctor-listings'] ?? null,
    reviews: attentionCounts['/moderation/reviews'] ?? null,
    qa: attentionCounts['/moderation/qa'] ?? null,
    answers: attentionCounts['/moderation/answers'] ?? null,
    reports: attentionCounts['/moderation/reports'] ?? null,
    leads: attentionCounts['/leads'] ?? null,
  };

  const totals = {
    doctors: requireReadCount(doctorsRes.count, doctorsRes.error),
    hospitals: requireReadCount(hospitalsRes.count, hospitalsRes.error),
  };
  const activity = requireReadData(auditRes.data, auditRes.error);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-admin-h1 text-neutral-900">স্বাগতম, {session.name}</h1>
        <p className="mt-1 text-admin-body text-neutral-500">
          {totals.doctors.toLocaleString('bn-IN')} ডাক্তার · {totals.hospitals.toLocaleString('bn-IN')} হাসপাতাল
        </p>
      </header>

      <AttentionCards pending={pending} />
      <SummaryCards totals={totals} />
      <RecentActivity activity={activity} />
    </div>
  );
}
