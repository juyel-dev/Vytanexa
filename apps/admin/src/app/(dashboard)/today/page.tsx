import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@vytanexa/database';
import { requireRole } from '@/lib/supabase/auth-verify';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { istToday, toTime } from '@/lib/admin-schedule';
import { BOARD_FILTERS, boardState, isStale, parseBoardFilter, type BoardFilter, type BoardState } from '@/lib/today-board';
import { getT } from '@vytanexa/i18n/server';

export const dynamic = 'force-dynamic';

const MAX_DOCTORS = 500;
const FILTER_KEY: Record<BoardFilter, string> = {
  all: 'todayBoardAll',
  off: 'todayBoardOff',
  late: 'todayBoardLate',
  stale: 'todayBoardStale',
};
const STATE_KEY: Record<BoardState, string> = {
  now: 'todayBoardNow',
  upcoming: 'todayBoardUpcoming',
  past: 'todayBoardPast',
  late: 'todayBoardLate',
  off: 'todayBoardOffState',
};

/** Today's published visits of all public doctors. Read-only; changes are made on the doctor's page. */
export default async function TodayBoardPage(props: { searchParams: Promise<{ filter?: string }> }) {
  const t = await getT('nav');
  const filter = parseBoardFilter((await props.searchParams).filter);
  await requireRole('admin');
  const supabase = createServiceRoleClient();
  // The public schedule function is granted to anon, not to the service role.
  const publicClient = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const today = istToday();
  const ist = new Date(Date.now() + 330 * 60_000);
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();

  const doctors = await supabase.from('doctors').select('id, name_translations, slug')
    .eq('verification_status', 'verified').eq('hidden_by_doctor', false).is('deleted_at', null)
    .order('slug', { ascending: true }).limit(MAX_DOCTORS);
  const ids = (doctors.data ?? []).map((d) => d.id);
  const chunks = Array.from({ length: Math.ceil(ids.length / 50) }, (_, i) => ids.slice(i * 50, i * 50 + 50));
  const [schedules, statuses, confirmations] = await Promise.all([
    Promise.all(chunks.map((c) => publicClient.rpc('get_public_doctor_effective_schedule', { p_doctor_ids: c, p_from: today, p_to: today }))),
    supabase.from('doctor_day_status').select('doctor_id, kind, late_minutes').eq('on_date', today),
    supabase.from('doctor_schedule_confirmations').select('doctor_id, confirmed_at'),
  ]);

  const failed = doctors.error || statuses.error || schedules.some((s) => s.error);
  if (failed) {
    return <div className="rounded-lg border border-emergency-200 bg-emergency-50 p-6 text-admin-body text-emergency-700">{t('todayBoardLoadFailed')}</div>;
  }

  const rows = schedules
    .flatMap((s) => s.data ?? [])
    .map((v) => {
      const doctor = doctors.data!.find((d) => d.id === v.doctor_id)!;
      const names = doctor.name_translations as { en?: string; bn?: string } | null;
      const status = statuses.data!.find((s) => s.doctor_id === v.doctor_id);
      const confirmedAt = confirmations.data?.find((c) => c.doctor_id === v.doctor_id)?.confirmed_at ?? null;
      return {
        ...v,
        name: names?.bn || names?.en || doctor.slug,
        state: boardState(v, (status?.kind as 'late' | 'off' | undefined) ?? null, minutes),
        lateMinutes: status?.late_minutes ?? null,
        confirmedAt,
      };
    })
    .filter((r) => filter === 'all' || (filter === 'stale' ? isStale(r.confirmedAt) : r.state === filter))
    .sort((a, b) => a.start_min - b.start_min || a.name.localeCompare(b.name));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-admin-h1 text-neutral-900">{t('todayBoard')}</h1>
        <p className="mt-1 text-admin-body text-neutral-500">{today} · {t('todayBoardIntro')}</p>
        {ids.length === MAX_DOCTORS && <p className="text-admin-body text-emergency-700">{t('todayBoardCapped', { max: MAX_DOCTORS })}</p>}
      </div>
      <nav className="flex flex-wrap gap-2" aria-label={t('todayBoardFilter')}>
        {BOARD_FILTERS.map((f) => (
          <Link key={f} href={`/today?filter=${f}`} aria-current={f === filter ? 'page' : undefined}
            className={`min-h-[44px] rounded-full px-4 py-2.5 text-admin-body ${f === filter ? 'bg-brand-600 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'}`}>
            {t(FILTER_KEY[f] as Parameters<typeof t>[0])}
          </Link>
        ))}
      </nav>
      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-left text-admin-body">
          <thead className="border-b border-neutral-200 text-neutral-500">
            <tr>{[t('todayBoardDoctor'), t('todayBoardChamber'), t('todayBoardTime'), t('todayBoardState'), t('todayBoardConfirmed')].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.doctor_id}:${r.chamber_id}:${r.source}:${r.start_min}`} className="border-b border-neutral-200 last:border-0">
                <td className="px-4 py-3"><Link href={`/doctors/${r.doctor_id}`} className="font-medium text-brand-600 hover:underline">{r.name}</Link></td>
                <td className="px-4 py-3 text-neutral-900">{r.chamber_name}</td>
                <td className="px-4 py-3 tabular-nums text-neutral-900">{toTime(r.start_min)} – {toTime(r.end_min)}</td>
                <td className="px-4 py-3 text-neutral-900">{t(STATE_KEY[r.state] as Parameters<typeof t>[0])}{r.state === 'late' && r.lateMinutes ? ` (${t('todayBoardLateMinutes', { minutes: r.lateMinutes })})` : ''}</td>
                <td className="px-4 py-3 text-neutral-500">{r.confirmedAt ? new Date(r.confirmedAt).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }) : t('todayBoardNever')}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-neutral-500">{t('todayBoardEmpty')}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
