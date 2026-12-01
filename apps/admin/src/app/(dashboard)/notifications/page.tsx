import { requireRole } from '@/lib/supabase/auth-verify';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { requireReadCount, requireReadData } from '@/lib/admin-read';
import { summarize, type DeliveryReport } from '@/lib/push-report';
import { NotificationsManager } from '@/components/notifications/NotificationsManager';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage({ searchParams }: { searchParams: { tab?: string } }) {
  await requireRole('admin');
  const supabase = createServiceRoleClient();
  const tab = searchParams.tab === 'personal' ? 'personal' : 'broadcasts';

  const [broadcastsRes, personalsRes] = await Promise.all([
    supabase.from('notifications').select('id, type, title, body, target_url, show_as_banner, is_active, is_draft, publish_at, push_dispatched_at, push_retry_at, expires_at, created_at').in('type', ['general', 'emergency']).order('created_at', { ascending: false }).limit(100),
    supabase.from('notifications').select('id, type, title, body, target_user_id, created_at').eq('type', 'personal').order('created_at', { ascending: false }).limit(100),
  ]);
  const broadcasts = requireReadData(broadcastsRes.data, broadcastsRes.error);
  const personals = requireReadData(personalsRes.data, personalsRes.error);

  // Delivery report per already-pushed announcement.
  const pushedIds = (broadcasts ?? []).filter((b) => b.push_dispatched_at).map((b) => b.id);
  const reports: Record<string, DeliveryReport> = {};
  if (pushedIds.length) {
    const reportRes = await supabase.rpc('push_delivery_summary', { p_ids: pushedIds });
    const rows = requireReadData(reportRes.data, reportRes.error);
    for (const id of pushedIds) reports[id] = summarize(rows.filter((r) => r.notification_id === id));
  }
  const retryAt: Record<string, string | null> = {};
  for (const b of broadcasts ?? []) retryAt[b.id] = (b as { push_retry_at?: string | null }).push_retry_at ?? null;

  // Device overview: counts only, never endpoints or keys.
  const since30 = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const count = (f: (q: ReturnType<typeof base>) => ReturnType<typeof base>) =>
    f(base()).then((r) => requireReadCount(r.count, r.error));
  function base() { return supabase.from('push_subscriptions').select('id', { count: 'exact', head: true }); }
  const [devTotal, devActive, devSignedIn] = await Promise.all([
    count((q) => q),
    count((q) => q.gte('last_seen_at', since30)),
    count((q) => q.not('user_id', 'is', null)),
  ]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-admin-h1 text-neutral-900">নোটিফিকেশন</h1>
        <p className="mt-1 text-admin-body text-neutral-500">ব্রডকাস্ট পাঠান বা ব্যক্তিগত লগ দেখুন।</p>
      </div>
      <p className="rounded-lg border border-admin-border bg-white px-4 py-2 text-admin-small text-neutral-600">
        push ডিভাইস: মোট {devTotal} · গত ৩০ দিনে সক্রিয় {devActive} · লগইন করা {devSignedIn} · অতিথি {devTotal - devSignedIn}
      </p>
      <NotificationsManager broadcasts={broadcasts as never} personals={personals as never} tab={tab} reports={reports} retryAt={retryAt} />
    </div>
  );
}
