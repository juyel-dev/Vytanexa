import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { SessionManager } from '@/components/doctor-portal/SessionManager';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getMyDoctorProfile } from '@/lib/queries/doctor-edit';
import { getMyWeeklySessions } from '@/lib/queries/doctor-portal';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: `${t('schedule.manageSessions.title')} | Vytanexa`, robots: { index: false, follow: false } };
}

export default async function ManageSessionsPage() {
  const supabase = createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Fschedule%2Fmanage');
  const mine = await getMyDoctorProfile(supabase);
  if (!mine) redirect('/doctor');

  const sessions = await getMyWeeklySessions(supabase, mine.doctor.id);
  const chambers = mine.chambers.map((c) => ({
    id: c.id,
    name: c.chamber_name,
    address: c.address_line,
    active: c.is_active,
  }));

  return <SessionManager chambers={chambers} sessions={sessions} />;
}
