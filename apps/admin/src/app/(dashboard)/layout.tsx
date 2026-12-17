import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { AdminSidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { AdminShellProvider } from '@/components/layout/AdminShellContext';
import styles from '@/components/layout/AdminShell.module.css';
import { getAdminSession } from '@/lib/supabase/auth-verify';
import { getModerationBadgeCounts } from '@/lib/moderation-counts';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) redirect('/login');

  const badgeCounts = await getModerationBadgeCounts();

  return (
    <AdminShellProvider>
      <div className="flex min-h-dvh bg-canvas">
        <AdminSidebar session={session} badgeCounts={badgeCounts} />
        <div className={styles.layoutColumn}>
          <Suspense
            fallback={
              <div className="h-[68px] shrink-0 border-b border-admin-border bg-white" />
            }
          >
            <TopBar session={session} badgeCounts={badgeCounts} />
          </Suspense>
          <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {children}
          </main>
        </div>
      </div>
    </AdminShellProvider>
  );
}
