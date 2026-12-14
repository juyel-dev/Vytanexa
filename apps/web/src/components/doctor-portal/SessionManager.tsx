'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Building2, CalendarDays, Check, ChevronLeft, Clock3, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { Notice } from '@/components/auth/ui';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { OverviewHeader } from '@/components/doctor-portal/overview-ui';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { DAYS } from '@/lib/doctor-edit';
import { formatMinutes } from '@/lib/ist-time';
import type { SessionRow } from '@/lib/doctor-schedule';
import { sessionRpcError, validateSessionForm } from '@/lib/session-manage';

type ChamberInfo = { id: string; name: string; address: string; active: boolean };
type Sheet = { chamberId: string; session: SessionRow | null; weekday: number } | null;

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary';
const TIME_INPUT = 'h-12 w-full rounded-xl border border-neutral-300 bg-white px-3 text-[15px] text-neutral-900 ' + FOCUS;

/** Weekly session manager: add, edit and delete a chamber's sessions. Every change goes through the overlap-checked RPCs. */
export function SessionManager({ chambers, sessions }: { chambers: ChamberInfo[]; sessions: SessionRow[] }) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [weekday, setWeekday] = useState(1);
  const [selectedDays, setSelectedDays] = useState<number[]>([1]);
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
      case 'invalidWeekdays': return t('schedule.manageSessions.err.invalidWeekdays');
      case 'tooMany': return t('schedule.manageSessions.err.tooMany');
      case 'gone': return t('schedule.manageSessions.err.gone');
      case 'signedOut': return t('editErrors.signedOut');
      default: return t('editErrors.generic');
    }
  };

  const openSheet = (chamberId: string, session: SessionRow | null, selectedDay?: number) => {
    const initialDay = session?.weekday ?? selectedDay ?? 1;
    setSheet({ chamberId, session, weekday: initialDay });
    setWeekday(initialDay);
    setSelectedDays([initialDay]);
    setStart(session ? formatMinutes(session.start_min) : '10:00');
    setEnd(session ? formatMinutes(session.end_min) : '13:00');
    setError(null);
  };
  const closeSheet = () => { if (!busy) setSheet(null); };

  const save = async () => {
    if (!sheet || busy) return;
    const weekdays = sheet.session ? [weekday] : selectedDays;
    const problem = validateSessionForm(weekdays, start, end);
    if (problem) { setError(t(`schedule.manageSessions.err.${problem}`)); return; }
    setBusy(true);
    setError(null);
    const client = createClient();
    const { error: rpcError } = sheet.session
      ? await client.rpc('doctor_save_session', {
          p_session_id: sheet.session.id,
          p_chamber_id: sheet.chamberId,
          p_weekday: weekday,
          p_start: start,
          p_end: end,
        })
      : await client.rpc('doctor_save_sessions_bulk', {
          p_chamber_id: sheet.chamberId,
          p_weekdays: weekdays,
          p_start: start,
          p_end: end,
        });
    setBusy(false);
    if (rpcError) { setError(wording(sessionRpcError(rpcError))); return; }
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

  const dayGroups = useMemo(() => DAYS.map((key, i) => ({
    key,
    weekday: i + 1,
    rows: sessions.filter((s) => s.weekday === i + 1).sort((a, b) => a.start_min - b.start_min),
  })), [sessions]);
  const totalMinutes = sessions.reduce((sum, s) => sum + s.end_min - s.start_min, 0);
  const chamberById = useMemo(() => new Map(chambers.map((c) => [c.id, c])), [chambers]);

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-4 pb-10 pt-1 sm:px-5">
      <OverviewHeader />

      <section className="overflow-hidden rounded-[28px] bg-gradient-to-br from-[#143B83] via-[#1D58B4] to-[#3980DC] p-5 text-white shadow-[0_16px_34px_rgba(30,88,183,0.2)]">
        <Link href="/doctor/chambers" className="inline-flex min-h-9 items-center gap-1 text-[12px] font-semibold text-blue-100 hover:text-white">
          <ChevronLeft className="h-4 w-4" />{t('schedule.manageSessions.back')}
        </Link>
        <div className="mt-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-100">{t('schedule.manageSessions.eyebrow')}</p>
            <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-[-0.035em] text-white">{t('schedule.manageSessions.title')}</h1>
            <p className="mt-1.5 max-w-[310px] text-[13px] leading-5 text-blue-50/90">{t('schedule.manageSessions.intro')}</p>
          </div>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20"><CalendarDays className="h-6 w-6" /></span>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3">
            <p className="text-[22px] font-bold tabular-nums">{sessions.length}</p>
            <p className="text-[11px] font-medium text-blue-100">{t('schedule.manageSessions.weeklySessions')}</p>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3">
            <p className="text-[22px] font-bold tabular-nums">{Math.floor(totalMinutes / 60)}h {totalMinutes % 60 ? totalMinutes % 60 + 'm' : ''}</p>
            <p className="text-[11px] font-medium text-blue-100">{t('schedule.manageSessions.plannedHours')}</p>
          </div>
        </div>
      </section>

      {rowError && <Notice>{rowError}</Notice>}

      {chambers.length === 0 ? (
        <section className="rounded-[26px] border border-[#DCE7FA] bg-white p-6 text-center shadow-[0_8px_26px_rgba(31,80,150,0.06)]">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-[#EAF2FF] text-[#1D5ED0]"><Building2 className="h-8 w-8" /></span>
          <h2 className="mt-4 text-[18px] font-bold text-[#142B4B]">{t('schedule.manageSessions.noChambers.title')}</h2>
          <p className="mt-1.5 text-[13px] leading-5 text-[#6B7C96]">{t('schedule.manageSessions.noChambers.body')}</p>
          <Link href="/doctor/chambers?tab=chamber" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1558C8] px-5 text-[13px] font-bold text-white">{t('schedule.manageSessions.noChambers.cta')}</Link>
        </section>
      ) : (
        <>
          <div className="flex items-start justify-between gap-3 px-1">
            <div>
              <h2 className="text-[17px] font-bold text-[#142B4B]">{t('schedule.manageSessions.weekAtGlance')}</h2>
              <p className="mt-0.5 text-[12px] leading-5 text-[#7889A2]">{t('schedule.manageSessions.weekAtGlanceBody')}</p>
            </div>
            <button type="button" onClick={() => { openSheet(chambers[0]!.id, null, 1); setSelectedDays([]); }} className="mt-0.5 min-h-10 shrink-0 rounded-xl border border-[#C9D9F2] bg-[#F1F6FF] px-3 text-[11px] font-bold text-[#245EB3] transition hover:bg-[#E5EFFF]">
              {t('schedule.manageSessions.bulkApply')}
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {dayGroups.map((group) => (
              <section key={group.key} className="overflow-hidden rounded-[23px] border border-[#DCE7FA] bg-white shadow-[0_5px_18px_rgba(31,80,150,0.045)]">
                <div className="flex items-center justify-between gap-3 border-b border-[#EDF1F7] bg-gradient-to-r from-[#F8FAFF] to-white px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className={'flex h-10 w-10 items-center justify-center rounded-[14px] text-[13px] font-bold ' + (group.rows.length ? 'bg-[#E7F0FF] text-[#1B5AC0]' : 'bg-[#F1F4F8] text-[#8997AA]')}>
                      {t(`chambers.dayShort.${group.key}`)}
                    </span>
                    <div>
                      <h3 className="text-[14px] font-bold text-[#203957]">{dayName(group.weekday)}</h3>
                      <p className="text-[11px] text-[#8593A7]">{group.rows.length ? t('schedule.manageSessions.sessionsOnDay', { count: group.rows.length }) : t('schedule.manageSessions.dayEmpty')}</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => openSheet(chambers[0]!.id, null, group.weekday)} className="flex h-9 items-center gap-1 rounded-xl bg-[#1558C8] px-3 text-[11px] font-bold text-white shadow-sm hover:bg-[#1049A8]">
                    <Plus className="h-4 w-4" />{t('schedule.manageSessions.add')}
                  </button>
                </div>

                {group.rows.length ? (
                  <div className="space-y-2 p-3">
                    {group.rows.map((s) => {
                      const chamber = chamberById.get(s.chamber_id);
                      return (
                        <article key={s.id} className="flex items-center gap-3 rounded-2xl border border-[#E7EDF6] bg-[#FBFCFE] p-3">
                          <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-[#EAF2FF] text-[#1D5ED0]">
                            <Clock3 className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-bold tabular-nums text-[#1D3555]">{rangeText(s)}</p>
                            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[#72839B]">
                              <MapPin className="h-3 w-3 shrink-0" />{chamber?.name ?? '—'}
                              {chamber && !chamber.active && <span className="ml-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600">{t('chambers.hiddenTag')}</span>}
                            </p>
                          </div>
                          <button type="button" onClick={() => openSheet(s.chamber_id, s)} aria-label={t('schedule.manageSessions.edit', { day: dayName(s.weekday), time: rangeText(s) })} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D9E4F2] bg-white text-[#275EAD] hover:bg-[#F0F5FF]">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => { setRowError(null); setConfirmId(s.id); }} aria-label={t('schedule.manageSessions.remove', { day: dayName(s.weekday), time: rangeText(s) })} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F0D9D9] bg-white text-rose-600 hover:bg-rose-50">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="px-4 py-4 text-center">
                    <p className="text-[12px] text-[#8796AA]">{t('schedule.manageSessions.noSessions')}</p>
                  </div>
                )}

                {confirmId && group.rows.some((s) => s.id === confirmId) && (
                  <div className="mx-3 mb-3 rounded-2xl border border-rose-100 bg-rose-50 p-3">
                    <p className="text-[12px] font-semibold text-rose-900">{t('schedule.manageSessions.confirmDelete')}</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={busy} onClick={() => setConfirmId(null)} className="min-h-10 flex-1 rounded-xl border border-rose-200 bg-white text-[12px] font-bold text-rose-800">{t('schedule.manageSessions.cancel')}</button>
                      <button type="button" disabled={busy} onClick={() => remove(confirmId)} className="min-h-10 flex-1 rounded-xl bg-rose-600 text-[12px] font-bold text-white">{t('schedule.manageSessions.confirmYes')}</button>
                    </div>
                  </div>
                )}
              </section>
            ))}
          </div>
        </>
      )}

      <BottomSheet
        open={sheet !== null}
        onClose={closeSheet}
        title={sheet?.session ? t('schedule.manageSessions.editTitle') : t('schedule.manageSessions.addTitle')}
      >
        <div className="flex flex-col gap-4 px-4 pb-5">
          <div className="rounded-2xl bg-gradient-to-r from-[#EFF5FF] to-[#F8FAFF] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#7890B2]">{t(sheet?.session ? 'schedule.manageSessions.selectedDay' : 'schedule.manageSessions.selectDays')}</p>
            <div className="mt-1 flex gap-1.5">
              {DAYS.map((d, i) => {
                const day = i + 1;
                const selected = sheet?.session ? weekday === day : selectedDays.includes(day);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      if (sheet?.session) setWeekday(day);
                      else setSelectedDays((current) => current.includes(day)
                        ? current.filter((value) => value !== day)
                        : [...current, day].sort((a, b) => a - b));
                    }}
                    className={'min-h-10 flex-1 rounded-xl text-[11px] font-bold ' + (selected ? 'bg-[#1558C8] text-white shadow-sm' : 'bg-white text-[#526985]')}
                  >
                    {t(`chambers.dayShort.${d}`)}
                  </button>
                );
              })}
            </div>
            {!sheet?.session && (
              <div className="mt-2 rounded-xl bg-[#F1F6FF] px-3 py-2">
                <p className="text-[10px] font-semibold text-[#527097]">{t('schedule.manageSessions.selectedDaysCount', { count: selectedDays.length })}</p>
                <p className="mt-1 text-[10px] leading-4 text-[#71839C]">{t('schedule.manageSessions.bulkAtomicHint')}</p>
              </div>
            )}
          </div>

          <label className="block">
            <span className="mb-1.5 block text-[12px] font-bold text-[#526985]">{t('schedule.manageSessions.chooseChamber')}</span>
            <select value={sheet?.chamberId ?? ''} onChange={(e) => setSheet((s) => s ? { ...s, chamberId: e.target.value } : s)} className={TIME_INPUT + ' border-[#D8E2F1]'}>
              {chambers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' · ' + t('chambers.hiddenTag')}</option>)}
            </select>
          </label>

          {activeChamber && <div className="flex items-center gap-2 rounded-xl bg-[#F6F8FC] px-3 py-2 text-[12px] text-[#627791]"><Building2 className="h-4 w-4 text-[#3069BE]" />{activeChamber.name}<span className="ml-auto text-[10px]">{activeChamber.active ? t('chambers.publicBadge') : t('chambers.hiddenTag')}</span></div>}
          {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] leading-5 text-rose-800">{error}</p>}

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-bold text-[#526985]">{t('schedule.manageSessions.start')}</span>
              <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className={TIME_INPUT + ' border-[#D8E2F1]'} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-bold text-[#526985]">{t('schedule.manageSessions.end')}</span>
              <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={TIME_INPUT + ' border-[#D8E2F1]'} />
            </label>
          </div>

          <div className="rounded-xl border border-[#E3EAF5] bg-[#F8FAFE] px-3 py-2.5 text-[11px] leading-5 text-[#71839C]">
            <Check className="mr-1 inline h-3.5 w-3.5 text-emerald-600" />{t('schedule.manageSessions.overlapHint')}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onClick={closeSheet} disabled={busy} className="min-h-12 rounded-2xl border border-[#D8E2F1] bg-white text-[14px] font-bold text-[#526985] disabled:opacity-50">{t('schedule.manageSessions.cancel')}</button>
            <button type="button" onClick={save} disabled={busy || (!sheet?.session && selectedDays.length === 0)} className="min-h-12 rounded-2xl bg-[#1558C8] text-[14px] font-bold text-white shadow-[0_5px_14px_rgba(21,88,200,0.2)] disabled:opacity-60">{busy ? t('schedule.manageSessions.saving') : sheet?.session ? t('schedule.manageSessions.save') : t('schedule.manageSessions.saveDays', { count: selectedDays.length })}</button>
          </div>
        </div>
      </BottomSheet>
    </main>
  );
}
