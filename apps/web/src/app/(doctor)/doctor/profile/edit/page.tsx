import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { TopBarSection } from '@/components/layout/TopBar';
import { ProfileEditor } from '@/components/doctor-portal/ProfileEditor';
import { PhotoUploader } from '@/components/doctor-portal/PhotoUploader';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getLatestPhotoSubmission, getMyDoctorProfile, getSpecialtyOptions } from '@/lib/queries/doctor-edit';
import { getLocalizer } from '@/lib/i18n';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: t('edit.title') + ' | Vytanexa', robots: { index: false, follow: false } };
}

export default async function DoctorProfileEditPage() {
  const { getLocalizedField } = await getLocalizer();
  const supabase = await createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Fprofile%2Fedit');

  const mine = await getMyDoctorProfile(supabase);
  if (!mine) redirect('/doctor');

  const t = await getT('doctorPortal');
  const [latestPhoto, specialtyRows] = await Promise.all([
    getLatestPhotoSubmission(supabase),
    getSpecialtyOptions(supabase),
  ]);
  const specialties = specialtyRows.map((c) => ({
    id: c.id,
    label: getLocalizedField(c.name_translations),
  }));

  return (
    <>
      <TopBarSection title={t('edit.title')} backHref="/doctor/profile" />
      <div className="mx-auto w-full max-w-[480px] px-4 pt-4">
        <PhotoUploader
          doctorId={mine.doctor.id}
          photoUrl={mine.doctor.photo_url}
          name={getLocalizedField(mine.doctor.name_translations)}
          latest={latestPhoto}
        />
      </div>
      <ProfileEditor profile={mine.doctor} specialties={specialties} />
    </>
  );
}
