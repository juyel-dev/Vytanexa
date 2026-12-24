import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { ChamberHome, type ChamberTab } from '@/components/doctor-portal/ChamberHome';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getAreaOptions, getMyDoctorProfile } from '@/lib/queries/doctor-edit';
import { getMyDayStatus } from '@/lib/queries/day-status';
import { getMyScheduleData } from '@/lib/queries/doctor-portal';
import { addDays, istNow, weekdayOf } from '@/lib/ist-time';
import { getLocalizer } from '@/lib/i18n';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: `${t('chambers.title')} | Vytanexa`, robots: { index: false, follow: false } };
}

/** Days the schedule tab can move back and forward from today. */
const DAYS_AHEAD = 60;

export default async function DoctorChambersPage(props: { searchParams?: Promise<{ tab?: string }> }) {
  const { getLocalizedField } = await getLocalizer();
  const searchParams = await props.searchParams;
  const supabase = await createClient();
  // Auth check and the profile read are independent; the redirect below still gates everything.
  const [currentUser, mine, areaRows] = await Promise.all([
    getCurrentUser(supabase),
    getMyDoctorProfile(supabase),
    getAreaOptions(supabase),
  ]);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Fchambers');
  if (!mine) redirect('/doctor');

  const areas = areaRows.map((l) => ({ id: l.id, label: getLocalizedField(l.name_translations) }));

  const todayKey = istNow().dateKey;
  const startKey = addDays(todayKey, 1 - weekdayOf(todayKey));
  const endKey = addDays(todayKey, DAYS_AHEAD);
  const dayCount = Math.floor((new Date(endKey + 'T00:00:00Z').getTime() - new Date(startKey + 'T00:00:00Z').getTime()) / 86_400_000) + 1;
  const [{ sessions, exceptions }, dayStatus] = await Promise.all([
    getMyScheduleData(supabase, mine.doctor.id, startKey, endKey),
    getMyDayStatus(supabase, mine.doctor.id, todayKey),
  ]);

  const chamberMap = Object.fromEntries(
    mine.chambers.map((c) => [c.id, { name: c.chamber_name, address: c.address_line, active: c.is_active }]),
  );

  const initialTab: ChamberTab = searchParams?.tab === 'chamber' ? 'chamber' : searchParams?.tab === 'planner' ? 'planner' : 'schedule';

  return (
    <ChamberHome
      initialTab={initialTab}
      chambers={mine.chambers}
      areas={areas}
      schedule={{
        todayKey,
        startKey,
        dayCount,
        sessions,
        exceptions: exceptions as never,
        chamberMap,
        dayStatus,
      }}
    />
  );
}
