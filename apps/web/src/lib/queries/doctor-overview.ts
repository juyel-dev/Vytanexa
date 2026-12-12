import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@vytanexa/database';
import { getMyDoctorHome } from '@/lib/queries/doctor-portal';
import { getLatestPhotoSubmission, getMyDoctorProfile, getSpecialtyOptions } from '@/lib/queries/doctor-edit';
import { profileCompleteness } from '@/lib/doctor-portal';
import { getLocalizedField } from '@/lib/i18n';
import { asPhotoFrame } from '@/lib/photo-frames';

type Client = SupabaseClient<Database>;

/**
 * Everything the Doctor Home and Doctor Profile screens show, loaded once.
 * Only real numbers: ratings come from the public doctor row (readable only while the
 * profile is verified and visible), patient requests from the doctor's own leads.
 * Returns null when the signed-in user does not manage a doctor profile.
 */
export async function loadDoctorOverview(supabase: Client) {
  const [home, mine, specialtyRows] = await Promise.all([
    getMyDoctorHome(supabase),
    getMyDoctorProfile(supabase),
    getSpecialtyOptions(supabase),
  ]);
  if (!home || !mine) return null;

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

  const publicVisible = home.verification_status === 'verified' && !home.hidden_by_doctor;

  let ratingAvg: number | null = null;
  let ratingCount = 0;
  if (publicVisible) {
    const { data, error } = await supabase
      .from('doctors')
      .select('rating_avg, rating_count')
      .eq('id', mine.doctor.id)
      .maybeSingle();
    if (error) throw new Error('Doctor rating query failed: ' + error.message);
    if (data) {
      ratingAvg = data.rating_avg === null ? null : Number(data.rating_avg);
      ratingCount = data.rating_count ?? 0;
    }
  }

  // Same filter as the Requests inbox (spam excluded); RLS limits rows to this doctor.
  const { count, error: leadError } = await supabase
    .from('leads')
    .select('id', { count: 'exact', head: true })
    .eq('doctor_id', mine.doctor.id)
    .neq('status', 'spam');
  if (leadError) throw new Error('Doctor request count failed: ' + leadError.message);

  const latestPhoto = await getLatestPhotoSubmission(supabase);

  return {
    doctorId: mine.doctor.id,
    latestPhoto,
    name: getLocalizedField(mine.doctor.name_translations) || null,
    slug: home.slug,
    photoUrl: mine.doctor.photo_url,
    photoFrame: asPhotoFrame(mine.doctor.photo_frame),
    bio: getLocalizedField(mine.doctor.bio_translations) || null,
    specialty: specialty ? getLocalizedField(specialty.name_translations) : null,
    degrees: mine.doctor.degree,
    languages: mine.doctor.languages,
    experienceYears: mine.doctor.experience_years ?? 0,
    status: home.verification_status,
    hidden: home.hidden_by_doctor,
    registrationUnverified: home.registration_unverified,
    registrationNo: mine.doctor.registration_no,
    registrationCouncil: mine.doctor.registration_council,
    views: home.view_count,
    activeChambers: home.chamber_count,
    completeness: completeness.percent,
    missing: completeness.missing,
    ratingAvg,
    ratingCount,
    patientRequests: count ?? 0,
    chambers: mine.chambers,
  };
}

export type DoctorOverview = NonNullable<Awaited<ReturnType<typeof loadDoctorOverview>>>;
