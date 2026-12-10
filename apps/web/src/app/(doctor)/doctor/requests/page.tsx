import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { TopBarSection } from '@/components/layout/TopBar';
import { DoctorRequestsList } from '@/components/doctor-portal/DoctorRequestsList';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getMyDoctorHome, getMyDoctorLeads } from '@/lib/queries/doctor-portal';
import { getMyDoctorProfile } from '@/lib/queries/doctor-edit';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: t('requests.title') + ' | Vytanexa', robots: { index: false, follow: false } };
}

export default async function DoctorRequestsPage() {
  const supabase = createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Frequests');

  // The profile ID comes from the signed-in owner's own database RPC.
  const doctorHome = await getMyDoctorHome(supabase);
  if (!doctorHome) redirect('/doctor');

  const [requests, profile] = await Promise.all([
    getMyDoctorLeads(supabase, doctorHome.doctor_id),
    getMyDoctorProfile(supabase),
  ]);

  const chamberNames = Object.fromEntries(
    (profile?.chambers ?? []).map((chamber) => [chamber.id, chamber.chamber_name])
  );
  const t = await getT('doctorPortal');

  return (
    <>
      <TopBarSection title={t('requests.title')} backHref="/doctor" />
      <DoctorRequestsList requests={requests} chamberNames={chamberNames} />
    </>
  );
}
