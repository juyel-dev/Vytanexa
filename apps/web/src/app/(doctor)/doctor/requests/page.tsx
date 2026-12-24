import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { DoctorRequestsList } from '@/components/doctor-portal/DoctorRequestsList';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getMyDoctorHome, getMyDoctorLeads } from '@/lib/queries/doctor-portal';
import { getMyDoctorProfile } from '@/lib/queries/doctor-edit';
import { getT } from '@vytanexa/i18n/server';
import { getLocalizer } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: t('requests.title') + ' | Vytanexa', robots: { index: false, follow: false } };
}

export default async function DoctorRequestsPage() {
  const { getLocalizedField } = await getLocalizer();
  const supabase = await createClient();
  const [currentUser, doctorHome, profile] = await Promise.all([
    getCurrentUser(supabase),
    getMyDoctorHome(supabase),
    getMyDoctorProfile(supabase),
  ]);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Frequests');
  // The profile ID comes from the signed-in owner's own database RPC.
  if (!doctorHome) redirect('/doctor');
  const requests = await getMyDoctorLeads(supabase, doctorHome.doctor_id);

  const chamberNames = Object.fromEntries((profile?.chambers ?? []).map((chamber) => [chamber.id, chamber.chamber_name]));

  const doctorName = getLocalizedField(profile?.doctor.name_translations ?? null);

  return <DoctorRequestsList requests={requests} chamberNames={chamberNames} doctorName={doctorName || undefined} />;
}
