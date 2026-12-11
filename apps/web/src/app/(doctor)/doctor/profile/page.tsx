import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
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

  const [home, mine, specialtyRows] = await Promise.all([
    getMyDoctorHome(supabase),
    getMyDoctorProfile(supabase),
    getSpecialtyOptions(supabase),
  ]);
  if (!home || !mine) redirect('/doctor');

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

  // Public doctor rows are readable only while verified and visible.
  // Do not bypass RLS for a private profile or fabricate review metrics.
  let ratingAvg: number | null = null;
  let ratingCount = 0;
  if (home.verification_status === 'verified' && !home.hidden_by_doctor) {
    const { data, error } = await supabase
      .from('doctors')
      .select('rating_avg, rating_count')
      .eq('id', mine.doctor.id)
      .maybeSingle();
    if (error) throw new Error('Doctor profile rating query failed: ' + error.message);
    if (data) {
      ratingAvg = data.rating_avg === null ? null : Number(data.rating_avg);
      ratingCount = data.rating_count ?? 0;
    }
  }

  return (
    <DoctorProfileOverview
      name={getLocalizedField(mine.doctor.name_translations) || 'Doctor'}
      slug={home.slug}
      photoUrl={mine.doctor.photo_url}
      bio={getLocalizedField(mine.doctor.bio_translations) || null}
      specialty={specialty ? getLocalizedField(specialty.name_translations) : null}
      degrees={mine.doctor.degree}
      languages={mine.doctor.languages}
      experienceYears={mine.doctor.experience_years ?? 0}
      status={home.verification_status}
      hidden={home.hidden_by_doctor}
      registrationUnverified={home.registration_unverified}
      views={home.view_count}
      activeChambers={home.chamber_count}
      completeness={completeness.percent}
      ratingAvg={ratingAvg}
      ratingCount={ratingCount}
      chambers={mine.chambers}
    />
  );
}
