import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { TopBarSection } from '@/components/layout/TopBar';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getIsDoctor } from '@/lib/queries/doctor-portal';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: `${t('requests.title')} | Vytanexa`, robots: { index: false, follow: false } };
}

export default async function DoctorRequestsPage() {
  const supabase = createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Frequests');
  if (!(await getIsDoctor(supabase))) redirect('/doctor');

  const t = await getT('doctorPortal');
  return (
    <>
      <TopBarSection title={t('requests.title')} backHref="/doctor" />
      <main className="mx-auto flex w-full max-w-[640px] flex-col gap-3 px-4 py-6">
        <h1 className="text-[18px] font-semibold text-neutral-900">{t('requests.title')}</h1>
        <p className="rounded-2xl border border-neutral-200 bg-white p-4 text-[14px] leading-6 text-neutral-600">
          {t('requests.notReady')}
        </p>
      </main>
    </>
  );
}
