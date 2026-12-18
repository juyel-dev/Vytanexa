import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/layout/AdminShell';
import { getAdminSession } from '@/lib/supabase/auth-verify';
import { getAdminAttentionCounts } from '@/lib/moderation-counts';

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
    <AdminShell session={session} badgeCounts={badgeCounts}>
      {children}
    </AdminShell>
  );
}
