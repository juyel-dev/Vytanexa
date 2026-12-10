import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { TopBarSection } from '@/components/layout/TopBar';
import { DoctorProfileOverview } from '@/components/doctor-portal/DoctorProfileOverview';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getMyDoctorHome } from '@/lib/queries/doctor-portal';
import { getMyDoctorProfile, getSpecialtyOptions } from '@/lib/queries/doctor-edit';
import { profileCompleteness } from '@/lib/doctor-portal';
import { getLocalizedField } from '@/lib/i18n';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: t('profile.title') + ' | Vytanexa', robots: { index: false, follow: false } };
}

/** Professional Profile overview; editing lives on the separate /edit route. */
export default async function DoctorProfilePage() {
  const supabase = createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Fprofile');

  const home = await getMyDoctorHome(supabase);
  if (!home) redirect('/doctor');

  const [mine, specialtyRows] = await Promise.all([
    getMyDoctorProfile(supabase),
    getSpecialtyOptions(supabase),
  ]);
  if (!mine) redirect('/doctor');

  const t = await getT('doctorPortal');
  const specialty = specialtyRows.find((row) => row.id === mine.doctor.category_id);
  const completeness = profileCompleteness({
    photo_url: home.photo_url,
    bio_translations: home.bio_translations,
    degree: home.degree,
    expertise_tags: home.expertise_tags,
    languages: home.languages,
    experience_years: home.experience_years,
    chamber_count: home.chamber_count,
  });

  return (
    <>
      <TopBarSection title={t('profile.title')} backHref="/doctor" />
      <DoctorProfileOverview
        name={getLocalizedField(mine.doctor.name_translations) || t('title')}
        slug={home.slug}
        photoUrl={mine.doctor.photo_url}
        specialty={specialty ? getLocalizedField(specialty.name_translations) : null}
        degrees={mine.doctor.degree}
        experienceYears={mine.doctor.experience_years ?? 0}
        status={home.verification_status}
        hidden={home.hidden_by_doctor}
        registrationUnverified={home.registration_unverified}
        views={home.view_count}
        chambers={home.chamber_count}
        completeness={completeness.percent}
      />
    </>
  );
}
