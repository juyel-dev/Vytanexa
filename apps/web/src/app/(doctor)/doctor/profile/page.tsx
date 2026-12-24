import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { DoctorProfileOverview } from '@/components/doctor-portal/DoctorProfileOverview';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { loadDoctorOverview } from '@/lib/queries/doctor-overview';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: t('profile.title') + ' | Vytanexa', robots: { index: false, follow: false } };
}

/** Professional Profile overview; editing lives on the separate /edit route. */
export default async function DoctorProfilePage() {
  const supabase = await createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Fprofile');

  const overview = await loadDoctorOverview(supabase);
  if (!overview) redirect('/doctor');

  return <DoctorProfileOverview {...overview} name={overview.name || 'Doctor'} />;
}
