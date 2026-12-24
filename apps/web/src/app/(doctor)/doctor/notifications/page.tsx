import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { TopBarSection } from '@/components/layout/TopBar';
import { NotificationsClient } from '@/components/notifications/NotificationsClient';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getMyDoctorHome } from '@/lib/queries/doctor-portal';
import { getNotifications, getReadNotificationIds } from '@/lib/queries/notifications';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('common');
  return { title: t('notifications') + ' | Vytanexa', robots: { index: false, follow: false } };
}

/** Doctor notifications reuse the same personal notification store and read-state model. */
export default async function DoctorNotificationsPage() {
  const supabase = await createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Fnotifications');

  // A doctor account is required; notifications remain the owner's own rows under RLS.
  const doctorHome = await getMyDoctorHome(supabase);
  if (!doctorHome) redirect('/doctor');

  const [{ items: notifications, hasMore }, readIds] = await Promise.all([
    getNotifications(supabase),
    getReadNotificationIds(supabase, currentUser.authUser.id),
  ]);
  const t = await getT('common');

  return (
    <>
      <TopBarSection title={t('notifications')} backHref="/doctor" />
      <NotificationsClient
        notifications={notifications}
        initialHasMore={hasMore}
        initialReadIds={readIds}
        isSignedIn
        showPushToggle={false}
      />
    </>
  );
}
