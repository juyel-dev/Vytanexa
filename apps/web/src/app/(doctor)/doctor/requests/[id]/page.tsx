import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { DoctorRequestDetail } from '@/components/doctor-portal/DoctorRequestDetail';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getMyDoctorHome, getMyDoctorLead, getMyLeadOutcome } from '@/lib/queries/doctor-portal';
import { getMyDoctorProfile } from '@/lib/queries/doctor-edit';
import { getT } from '@vytanexa/i18n/server';
import { getLocalizer } from '@/lib/i18n';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: t('requests.detailTitle') + ' | Vytanexa', robots: { index: false, follow: false } };
}

export default async function DoctorRequestDetailPage(props: { params: Promise<{ id: string }> }) {
  const { getLocalizedField } = await getLocalizer();
  const params = await props.params;
  if (!UUID.test(params.id)) notFound();

  const supabase = await createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=' + encodeURIComponent('/doctor/requests/' + params.id));

  const home = await getMyDoctorHome(supabase);
  if (!home) redirect('/doctor');

  const lead = await getMyDoctorLead(supabase, home.doctor_id, params.id);
  if (!lead) notFound();

  const [profile, outcome] = await Promise.all([getMyDoctorProfile(supabase), getMyLeadOutcome(supabase, lead.id)]);
  const chamberName = lead.chamber_id ? (profile?.chambers ?? []).find((chamber) => chamber.id === lead.chamber_id)?.chamber_name ?? null : null;

  const doctorName = getLocalizedField(profile?.doctor.name_translations ?? null);

  return <DoctorRequestDetail lead={lead} chamberName={chamberName} doctorName={doctorName || undefined} outcome={outcome} />;
}
