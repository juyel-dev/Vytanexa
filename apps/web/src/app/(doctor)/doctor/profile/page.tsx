import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { TopBarSection } from '@/components/layout/TopBar';
import { ProfileEditor } from '@/components/doctor-portal/ProfileEditor';
import { PhotoUploader } from '@/components/doctor-portal/PhotoUploader';
import { BackToUserModeButton } from '@/components/doctor-portal/BackToUserModeButton';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getLatestPhotoSubmission, getMyDoctorProfile, getSpecialtyOptions } from '@/lib/queries/doctor-edit';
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
  const latestPhoto = await getLatestPhotoSubmission(supabase);
  const specialties = (await getSpecialtyOptions(supabase)).map((c) => ({ id: c.id, label: getLocalizedField(c.name_translations) }));
  return (
    <>
      <TopBarSection title={t('edit.title')} backHref="/doctor" />
      <div className="mx-auto w-full max-w-[640px] px-4 pt-4">
        <PhotoUploader doctorId={mine.doctor.id} photoUrl={mine.doctor.photo_url} name={getLocalizedField(mine.doctor.name_translations)} latest={latestPhoto} />
      </div>
      <ProfileEditor profile={mine.doctor} specialties={specialties} />
      <section className="mx-auto mt-2 flex w-full max-w-[640px] flex-col gap-3 px-4 pb-6">
        <h2 className="text-[14px] font-semibold text-neutral-700">{t('mode.manageAccount')}</h2>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4">
          <BackToUserModeButton />
        </div>
      </section>
    </>
  );
}
