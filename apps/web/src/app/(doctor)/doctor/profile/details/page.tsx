import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { DoctorProfileDetails } from '@/components/doctor-portal/DoctorProfileDetails';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { loadDoctorOverview } from '@/lib/queries/doctor-overview';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: t('ref.myProfile') + ' | Vytanexa', robots: { index: false, follow: false } };
}

/** Detailed profile view (opened by tapping the doctor card on the Profile tab). */
export default async function DoctorProfileDetailsPage() {
  const supabase = createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Fprofile%2Fdetails');
  const overview = await loadDoctorOverview(supabase);
  if (!overview) redirect('/doctor');
  return <DoctorProfileDetails {...overview} name={overview.name || 'Doctor'} />;
}
