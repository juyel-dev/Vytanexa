import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { TopBarSection } from '@/components/layout/TopBar';
import { ProfileEditor } from '@/components/doctor-portal/ProfileEditor';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getMyDoctorProfile, getSpecialtyOptions } from '@/lib/queries/doctor-edit';
import { getLocalizedField } from '@/lib/i18n';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: `${t('edit.title')} | Vytanexa`, robots: { index: false, follow: false } };
}

export default async function DoctorProfileEditPage() {
  const supabase = createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Fprofile');
  const mine = await getMyDoctorProfile(supabase);
  if (!mine) redirect('/doctor');

  const t = await getT('doctorPortal');
  const specialties = (await getSpecialtyOptions(supabase)).map((c) => ({ id: c.id, label: getLocalizedField(c.name_translations) }));
  return (
    <>
      <TopBarSection title={t('edit.title')} backHref="/doctor" />
      <ProfileEditor profile={mine.doctor} specialties={specialties} />
    </>
  );
}
