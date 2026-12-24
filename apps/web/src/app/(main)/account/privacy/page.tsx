import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { TopBarSection } from '@/components/layout/TopBar';
import { PrivacyDataClient } from '@/components/account/PrivacyDataClient';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('account');
  return { title: t('privacy.title') + ' | Vytanexa' };
}

/** Auth-guarded account privacy controls. */
export default async function AccountPrivacyPage() {
  const supabase = await createClient();
  const currentUser = await getCurrentUser(supabase);

  if (!currentUser) {
    redirect('/auth/login?returnUrl=/account/privacy');
  }

  const t = await getT('account');
  return (
    <>
      <TopBarSection title={t('privacy.title')} backHref="/account" />
      <PrivacyDataClient />
    </>
  );
}
