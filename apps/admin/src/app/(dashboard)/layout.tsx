import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/layout/AdminShell';
import { getAdminSession } from '@/lib/supabase/auth-verify';
import { getModerationBadgeCounts } from '@/lib/moderation-counts';

// The dashboard depends on the auth-cookie session (getAdminSession) —
// force dynamic so Next never attempts to prerender it (which would
// also hit the missing-env paths in this sandbox's build).
export const dynamic = 'force-dynamic';

/**
 * Dashboard layout — ADMIN-PANEL-SPEC.md § A02 "Route Map".
 *
 * Two-layer check (defense in depth, matching the RLS philosophy):
 * (1) here — `getAdminSession()` rejects non-operators at the layout
 *     level so no dashboard content ever renders for them;
 * (2) `requireRole(role)` on every server mutation route — never trusts
 *     the client to have hidden a button correctly.
 *
 * Shell: reconciled master plan A12 split step (b) — the #317 workspace
 * shell base (64px area rail + contextual panel + slim breadcrumb
 * header) replaces the old Sidebar + TopBar pair. Badge counts stay on
 * `getModerationBadgeCounts` here; the full attention-count contract
 * (doctor queues + leads, null-on-error) lands in split step (d).
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) redirect('/login');
  const badgeCounts = await getModerationBadgeCounts();

  return (
    <AdminShell session={session} badgeCounts={badgeCounts}>
      {children}
    </AdminShell>
  );
}
