import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { DailySchedulePager } from '@/components/doctor-portal/DailySchedulePager';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getMyScheduleData } from '@/lib/queries/doctor-portal';
import { getMyDoctorProfile } from '@/lib/queries/doctor-edit';
import { addDays, istNow, weekdayOf } from '@/lib/ist-time';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: `${t('schedule.title')} | Vytanexa`, robots: { index: false, follow: false } };
}

/** Days the pager can move back and forward from today. */
const DAYS_AHEAD = 60;

export default async function DoctorSchedulePage() {
  const supabase = createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Fschedule');
  const mine = await getMyDoctorProfile(supabase);
  if (!mine) redirect('/doctor');

  const todayKey = istNow().dateKey;
  const startKey = addDays(todayKey, 1 - weekdayOf(todayKey));
  const endKey = addDays(todayKey, DAYS_AHEAD);
  const dayCount = Math.floor((new Date(endKey + 'T00:00:00Z').getTime() - new Date(startKey + 'T00:00:00Z').getTime()) / 86_400_000) + 1;
  const { sessions, exceptions } = await getMyScheduleData(supabase, mine.doctor.id, startKey, endKey);

  const chambers = Object.fromEntries(
    mine.chambers.map((c) => [c.id, { name: c.chamber_name, address: c.address_line, active: c.is_active }])
  );

  return (
    <DailySchedulePager
      todayKey={todayKey}
      startKey={startKey}
      dayCount={DAYS_BACK + DAYS_AHEAD + 1}
      sessions={sessions}
      exceptions={exceptions as never}
      chambers={chambers}
    />
  );
}
