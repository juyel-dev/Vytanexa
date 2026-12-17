import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { requireReadCount, requireReadData } from '@/lib/admin-read';
import { requireAdmin } from '@/lib/supabase/auth-verify';
import { AttentionCards } from '@/components/dashboard/AttentionCards';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { SummaryCards } from '@/components/dashboard/SummaryCards';

/**
 * Dashboard Home — ADMIN-PANEL-SPEC.md § A03.
 *
 * Answers ONE question first: "আজ আমার কী করা দরকার?" — the
 * attention-needed row (pending queues) sits ABOVE the vanity-metrics
 * row (totals/charts), reversed from typical admin dashboards that
 * lead with charts. For a solo non-technical operator, "8 reviews
 * waiting" is actionable; a line chart is not — so it's positioned as
 * secondary/contextual, not the hero.
 *
 * Service-role reads: this is the admin panel, so reads bypass RLS
 * exactly as writes do (lib/supabase/service-role.ts). The acting
 * admin's identity is separately verified by the dashboard layout's
 * getAdminSession() guard; the service role is NOT a way to skip that
 * check — it's the mechanism by which an already-verified admin can
 * see the full dataset (pending moderation, all entities, audit log)
 * that RLS would otherwise hide from the anon key.
 */
export default async function DashboardPage() {
  // requireAdmin re-checks the session independently of the layout —
  // defense in depth per A02 (layout hides, routes enforce).
  const session = await requireAdmin();
  const supabase = createServiceRoleClient();

  // Parallel reads — each is independent, no N+1.
  const [reviewsRes, qaRes, reportsRes, leadsRes] = await Promise.all([
    supabase
      .from('reviews')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending')
      .is('deleted_at', null),
    supabase
      .from('questions')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending')
      .is('deleted_at', null),
    supabase
      .from('data_reports')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'open'),
    supabase
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'new'),
  ]);

  const [doctorsRes, hospitalsRes, auditRes] = await Promise.all([
    supabase.from('doctors').select('id', { count: 'exact', head: true }),
    supabase.from('hospitals').select('id', { count: 'exact', head: true }),
    supabase
      .from('audit_logs')
      .select('action, entity_type, entity_id, created_at, admin_id, admin_users(name)')
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  const pending = {
    reviews: requireReadCount(reviewsRes.count, reviewsRes.error),
    qa: requireReadCount(qaRes.count, qaRes.error),
    reports: requireReadCount(reportsRes.count, reportsRes.error),
    leads: requireReadCount(leadsRes.count, leadsRes.error),
  };
  const totals = {
    doctors: requireReadCount(doctorsRes.count, doctorsRes.error),
    hospitals: requireReadCount(hospitalsRes.count, hospitalsRes.error),
  };
  const activity = requireReadData(auditRes.data, auditRes.error);

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-8 py-2 sm:gap-9">
      <div className="flex flex-col gap-2 border-b border-neutral-200/70 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.13em] text-neutral-400">VYTANEXA · ADMIN WORKSPACE</p>
          <h1 className="mt-2 text-[27px] font-semibold leading-tight tracking-[-0.045em] text-neutral-900 sm:text-[30px]">স্বাগতম, {session.name}</h1>
          <p className="mt-1.5 text-[12px] text-neutral-500">
            {totals.doctors.toLocaleString('bn-IN')} ডাক্তার <span className="px-1 text-neutral-300">·</span> {totals.hospitals.toLocaleString('bn-IN')} হাসপাতাল <span className="px-1 text-neutral-300">·</span> সর্বশেষ অ্যাডমিন কার্যকলাপ
          </p>
        </div>
      </div>

      <AttentionCards pending={pending} />

      <SummaryCards totals={totals} />

      <RecentActivity activity={activity} />

      {pending.reviews === 0 &&
        pending.qa === 0 &&
        pending.reports === 0 &&
        pending.leads === 0 && (
          <div className="rounded-lg border border-life-200 bg-life-50 px-4 py-3 text-admin-body text-life-800">
            🎉 এই মুহূর্তে অনুমোদনের অপেক্ষায় কিছু নেই — সব আপ টু ডেট!
          </div>
        )}
    </div>
  );
}