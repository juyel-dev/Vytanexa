'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ChevronLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { Notice } from '@/components/auth/ui';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { CARD, OverviewHeader } from '@/components/doctor-portal/overview-ui';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { DAYS } from '@/lib/doctor-edit';
import { formatMinutes } from '@/lib/ist-time';
import type { SessionRow } from '@/lib/doctor-schedule';
import { sessionRpcError, sessionsForChamber, validateSessionForm, WORKDAYS } from '@/lib/session-manage';

type ChamberInfo = { id: string; name: string; address: string; active: boolean };
type Sheet = { chamberId: string; session: SessionRow | null } | null;

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary';
const TIME_INPUT = 'h-12 w-full rounded-xl border border-neutral-300 bg-white px-3 text-[15px] text-neutral-900 ' + FOCUS;

/** Weekly session manager: add, edit and delete a chamber's sessions. Every change goes through the overlap-checked RPCs. */
export function SessionManager({ chambers, sessions }: { chambers: ChamberInfo[]; sessions: SessionRow[] }) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [days, setDays] = useState<number[]>([]);
  const [start, setStart] = useState('10:00');
  const [end, setEnd] = useState('13:00');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  const dayName = (weekday: number) => t(`days.${DAYS[weekday - 1]!}`);
  const rangeText = (s: SessionRow) =>
    t('chambers.timeRange', { open: formatClock(formatMinutes(s.start_min)), close: formatClock(formatMinutes(s.end_min)) });

  const wording = (e: ReturnType<typeof sessionRpcError>): string => {
    switch (e.kind) {
      case 'overlap':
        return e.clash
          ? t('schedule.manageSessions.err.overlap', {
              chamber: e.clash.chamber,
              start: formatClock(e.clash.start),
              end: formatClock(e.clash.end),
            })
          : t('schedule.manageSessions.err.overlapUnknown');
      case 'timeRange': return t('schedule.manageSessions.err.timeRange');
      case 'tooMany': return t('schedule.manageSessions.err.tooMany');
      case 'gone': return t('schedule.manageSessions.err.gone');
      case 'signedOut': return t('editErrors.signedOut');
      default: return t('editErrors.generic');
    }
  };

  const openSheet = (chamberId: string, session: SessionRow | null) => {
    setSheet({ chamberId, session });
    setDays(session ? [session.weekday] : []);
    setStart(session ? formatMinutes(session.start_min) : '10:00');
    setEnd(session ? formatMinutes(session.end_min) : '13:00');
    setError(null);
  };
  const closeSheet = () => { if (!busy) setSheet(null); };

  const toggleDay = (n: number) => {
    if (sheet?.session) { setDays([n]); return; }
    setDays((cur) => (cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n].sort((a, b) => a - b)));
  };

  const save = async () => {
    if (!sheet || busy) return;
    const problem = validateSessionForm(days, start, end);
    if (problem) { setError(t(`schedule.manageSessions.err.${problem}`)); return; }
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const remaining = [...days];
    for (const weekday of days) {
      const { error: rpcError } = await supabase.rpc('doctor_save_session', {
        p_session_id: sheet.session?.id ?? null,
        p_chamber_id: sheet.chamberId,
        p_weekday: weekday,
        p_start: start,
        p_end: end,
      });
      if (rpcError) {
        // Days saved before the failure stay saved; keep only the unsaved ones selected.
        setDays(remaining);
        setError(t('schedule.manageSessions.onDay', { day: dayName(weekday), message: wording(sessionRpcError(rpcError)) }));
        setBusy(false);
        router.refresh();
        return;
      }
      remaining.shift();
    }
    setBusy(false);
    setSheet(null);
    router.refresh();
  };

  const remove = async (id: string) => {
    if (busy) return;
    setBusy(true);
    setRowError(null);
    const { error: rpcError } = await createClient().rpc('doctor_delete_session', { p_session_id: id });
    setBusy(false);
    if (rpcError) { setRowError(wording(sessionRpcError(rpcError))); return; }
    setConfirmId(null);
    router.refresh();
  };

  const activeChamber = sheet ? chambers.find((c) => c.id === sheet.chamberId) : undefined;

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 pb-8 pt-1 sm:px-5">
      <OverviewHeader />

      <section className="space-y-1">
        <Link href="/doctor/schedule" className={'-ml-1 inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-dp-primary ' + FOCUS}>
          <ChevronLeft className="h-4 w-4" aria-hidden /> {t('schedule.manageSessions.back')}
        </Link>
        <h1 className="text-[28px] font-semibold leading-8 tracking-[-0.035em] text-neutral-950">{t('schedule.manageSessions.title')}</h1>
        <p className="text-[14px] leading-5 text-neutral-600">{t('schedule.manageSessions.intro')}</p>
      </section>

      {rowError && <Notice>{rowError}</Notice>}

      {chambers.length === 0 ? (
        <div className={CARD + ' p-5 text-center'}>
          <p className="text-[15px] font-semibold text-neutral-900">{t('schedule.manageSessions.noChambers.title')}</p>
          <p className="mt-1 text-[14px] leading-6 text-neutral-600">{t('schedule.manageSessions.noChambers.body')}</p>
          <Link href="/doctor/chambers" className={'mt-3 inline-flex min-h-11 items-center rounded-xl border border-dp-action px-4 text-[14px] font-semibold text-dp-action-dark ' + FOCUS}>
            {t('schedule.manageSessions.noChambers.cta')}
          </Link>
        </div>
      ) : (
        chambers.map((chamber) => {
          const rows = sessionsForChamber(sessions, chamber.id);
          return (
            <section key={chamber.id} className={CARD + ' overflow-hidden'}>
              <div className="px-4 pb-2 pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[16px] font-semibold text-dp-ink">{chamber.name}</h2>
                  {!chamber.active && <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-600">{t('chambers.hiddenTag')}</span>}
                </div>
                <p className="line-clamp-1 text-[13px] text-dp-body">{chamber.address}</p>
              </div>

              {rows.length === 0 ? (
                <p className="px-4 pb-3 text-[13px] text-dp-muted">{t('schedule.manageSessions.noSessions')}</p>
              ) : (
                <ul className="divide-y divide-neutral-100 border-t border-neutral-100">
                  {rows.map((s) => (
                    <li key={s.id} className="flex items-center gap-2 px-4 py-1.5">
                      {confirmId === s.id ? (
                        <>
                          <p className="min-w-0 flex-1 text-[14px] font-semibold text-neutral-900">{t('schedule.manageSessions.confirmDelete')}</p>
                          <button type="button" onClick={() => setConfirmId(null)} disabled={busy} className={'min-h-11 rounded-xl px-3 text-[14px] font-semibold text-neutral-700 ' + FOCUS}>
                            {t('schedule.manageSessions.cancel')}
                          </button>
                          <button type="button" onClick={() => remove(s.id)} disabled={busy} className={'min-h-11 rounded-xl bg-rose-600 px-3 text-[14px] font-semibold text-white disabled:opacity-60 ' + FOCUS}>
                            {t('schedule.manageSessions.confirmYes')}
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="w-11 shrink-0 text-[14px] font-semibold text-dp-ink" title={dayName(s.weekday)}>{t(`chambers.dayShort.${DAYS[s.weekday - 1]!}`)}</span>
                          <span className="min-w-0 flex-1 whitespace-nowrap text-[14px] tabular-nums text-dp-body">{rangeText(s)}</span>
                          <button
                            type="button"
                            onClick={() => openSheet(chamber.id, s)}
                            aria-label={t('schedule.manageSessions.edit', { day: dayName(s.weekday), time: rangeText(s) })}
                            className={'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-dp-primary hover:bg-dp-wash ' + FOCUS}
                          >
                            <Pencil className="h-[18px] w-[18px]" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => { setRowError(null); setConfirmId(s.id); }}
                            aria-label={t('schedule.manageSessions.remove', { day: dayName(s.weekday), time: rangeText(s) })}
                            className={'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-rose-600 ' + FOCUS}
                          >
                            <Trash2 className="h-[18px] w-[18px]" aria-hidden />
                          </button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              <div className="border-t border-neutral-100 p-3">
                <button
                  type="button"
                  onClick={() => openSheet(chamber.id, null)}
                  className={'flex min-h-12 w-full items-center justify-center gap-1.5 rounded-xl border border-dp-action bg-white text-[15px] font-semibold text-dp-action-dark transition-colors hover:bg-dp-wash ' + FOCUS}
                >
                  <Plus className="h-[18px] w-[18px]" aria-hidden /> {t('schedule.manageSessions.add')}
                </button>
              </div>
            </section>
          );
        })
      )}

      <BottomSheet
        open={sheet !== null}
        onClose={closeSheet}
        title={sheet?.session ? t('schedule.manageSessions.editTitle') : t('schedule.manageSessions.addTitle')}
      >
        <div className="flex flex-col gap-4 px-4 pb-5">
          {activeChamber && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[14px] font-semibold text-dp-ink">{activeChamber.name}</p>
              {!activeChamber.active && <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-600">{t('chambers.hiddenTag')}</span>}
            </div>
          )}
          {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] leading-5 text-rose-800">{error}</p>}

          <div>
            <p className="text-[13px] font-semibold text-neutral-800">{t('schedule.manageSessions.days')}</p>
            <div className="mt-2 grid grid-cols-7 gap-1" role="group" aria-label={t('schedule.manageSessions.days')}>
              {DAYS.map((d, i) => {
                const n = i + 1;
                const on = days.includes(n);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    aria-label={t(`days.${d}`)}
                    onClick={() => toggleDay(n)}
                    className={
                      'min-h-11 rounded-xl border px-0.5 text-[13px] font-semibold transition-colors ' + FOCUS + ' ' +
                      (on ? 'border-dp-action bg-dp-action text-white' : 'border-neutral-300 bg-white text-neutral-700')
                    }
                  >
                    {t(`chambers.dayShort.${d}`)}
                  </button>
                );
              })}
            </div>
          </div>

          {!sheet?.session && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { setDays([...WORKDAYS]); setStart('10:00'); setEnd('13:00'); }} className={'min-h-11 rounded-full border border-neutral-300 bg-white px-3.5 text-[13px] font-semibold text-neutral-800 hover:bg-neutral-50 ' + FOCUS}>
                {t('chambers.presetMorning')}
              </button>
              <button type="button" onClick={() => { setDays([...WORKDAYS]); setStart('17:00'); setEnd('20:00'); }} className={'min-h-11 rounded-full border border-neutral-300 bg-white px-3.5 text-[13px] font-semibold text-neutral-800 hover:bg-neutral-50 ' + FOCUS}>
                {t('chambers.presetEvening')}
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-neutral-700">{t('schedule.manageSessions.start')}</span>
              <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className={TIME_INPUT} />
            </label>
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-neutral-700">{t('schedule.manageSessions.end')}</span>
              <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={TIME_INPUT} />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onClick={closeSheet} disabled={busy} className={'min-h-12 rounded-2xl border border-neutral-300 bg-white text-[15px] font-semibold text-neutral-800 disabled:opacity-50 ' + FOCUS}>
              {t('schedule.manageSessions.cancel')}
            </button>
            <button type="button" onClick={save} disabled={busy} className={'min-h-12 rounded-2xl bg-dp-action text-[15px] font-semibold text-white transition-colors hover:bg-dp-action-dark disabled:opacity-60 ' + FOCUS}>
              {busy ? t('schedule.manageSessions.saving') : t('schedule.manageSessions.save')}
            </button>
          </div>
        </div>
      </BottomSheet>
    </main>
  );
}
