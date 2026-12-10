import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BackToUserModeButton } from '@/components/doctor-portal/BackToUserModeButton';
import { getCurrentUser } from '@/lib/current-user';
import { getIsDoctor } from '@/lib/queries/doctor-portal';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@vytanexa/i18n/server';

export const metadata: Metadata = {
  title: 'Doctor Mode | Vytanexa',
  robots: { index: false, follow: false },
};

export default async function DoctorModeComingSoonPage() {
  const supabase = createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor-mode');
  if (!(await getIsDoctor(supabase))) redirect('/');

  const t = await getT('doctorPortal');
  return (
    <main className="flex min-h-dvh w-full flex-col items-center justify-center gap-7 bg-black px-6 text-white">
      <h1 className="text-center text-[30px] font-semibold tracking-tight">{t('mode.comingSoon')}</h1>
      <BackToUserModeButton />
    </main>
  );
}
