'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Building2, CalendarDays, Check, ChevronLeft, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { Notice } from '@/components/auth/ui';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { OverviewHeader } from '@/components/doctor-portal/overview-ui';
import { useResolvedLocale } from '@/lib/i18n-client';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { DAYS } from '@/lib/doctor-edit';
import { formatMinutes, istNow } from '@/lib/ist-time';
import { validityFromDate, validityFromInput, validityToDate, validityToInput, type SessionRow } from '@/lib/doctor-schedule';
import { sessionRpcError, validateSessionForm } from '@/lib/session-manage';

type ChamberInfo = { id: string; name: string; address: string; active: boolean };
type Sheet = { chamberId: string; session: SessionRow | null; weekday: number } | null;

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary';
const TIME_INPUT = 'h-12 w-full rounded-dp-sm border border-dp-line bg-white px-3 text-[15px] text-dp-ink ' + FOCUS;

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
  const [validFrom, setValidFrom] = useState('');
  const [validTo, setValidTo] = useState('');

  const locale = useResolvedLocale();
  const dateLocale = locale === 'bn' ? 'bn-IN' : locale === 'hi' ? 'hi-IN' : 'en-IN';
  const todayKey = istNow().dateKey;
  // Expired seasons are history: keep them out of the planning list.
  const visibleSessions = sessions.filter((s) => !s.effective_to || s.effective_to >= todayKey);

  const fmtDate = (key: string) =>
    new Intl.DateTimeFormat(dateLocale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${key}T00:00:00Z`));
  const validityLabel = (s: SessionRow) => {
    const from = validityFromInput(s.effective_from);
    const to = validityToInput(s.effective_to);
    if (!from && !to) return '';
    if (from && to) return `${fmtDate(from)} – ${fmtDate(to)}`;
    if (from) return t('schedule.manageSessions.validityFromDate', { date: fmtDate(from) });
    return t('schedule.manageSessions.validityUntil', { date: fmtDate(to) });
  };
  const monthEndKey = () => {
    const d = new Date(`${todayKey}T00:00:00Z`);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  };
  const seasonEndKey = () => {
    const d = new Date(`${todayKey}T00:00:00Z`);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 3, d.getUTCDate() - 1)).toISOString().slice(0, 10);
  };
  const applyValidityPreset = (preset: 'ongoing' | 'month' | 'season') => {
    if (preset === 'ongoing') { setValidFrom(''); setValidTo(''); }
    else if (preset === 'month') { setValidFrom(todayKey); setValidTo(monthEndKey()); }
    else { setValidFrom(todayKey); setValidTo(seasonEndKey()); }
  };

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
      case 'dateRange': return t('schedule.manageSessions.err.dateRange');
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
    setValidFrom(validityFromInput(session?.effective_from));
    setValidTo(validityToInput(session?.effective_to));
    setError(null);
  };
  const closeSheet = () => { if (!busy) setSheet(null); };

  const save = async () => {
    if (!sheet || busy) return;
    const weekdays = sheet.session ? [weekday] : selectedDays;
    const problem = validateSessionForm(weekdays, start, end, validFrom, validTo);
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
          p_effective_from: validityFromDate(validFrom),
          p_effective_to: validityToDate(validTo),
        })
      : await client.rpc('doctor_save_sessions_bulk', {
          p_chamber_id: sheet.chamberId,
          p_weekdays: weekdays,
          p_start: start,
          p_end: end,
          p_effective_from: validityFromDate(validFrom),
          p_effective_to: validityToDate(validTo),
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
    rows: visibleSessions.filter((s) => s.weekday === i + 1).sort((a, b) => a.start_min - b.start_min),
  })), [visibleSessions]);
  const totalMinutes = visibleSessions.reduce((sum, s) => sum + s.end_min - s.start_min, 0);
  const chamberById = useMemo(() => new Map(chambers.map((c) => [c.id, c])), [chambers]);

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-4 pb-10 pt-1 sm:px-5">
      <OverviewHeader />

      <section className="relative animate-dp-rise overflow-hidden rounded-dp-xl bg-gradient-to-br from-life-700 via-life-700 to-life-600 p-5 text-white shadow-dp-float motion-reduce:animate-none">
        <span aria-hidden className="absolute -right-10 -top-14 h-36 w-36 rounded-full bg-white/10" />
        <span aria-hidden className="absolute -bottom-14 right-14 h-24 w-24 rounded-full bg-white/[0.07]" />
        <Link href="/doctor/chambers" className="dp-press relative inline-flex min-h-9 items-center gap-1 rounded-full pr-2 text-[13px] font-semibold text-white/85 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
          <ChevronLeft className="h-4 w-4" aria-hidden />{t('schedule.manageSessions.back')}
        </Link>
        <div className="relative mt-2 flex items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-dp-md bg-white/15 ring-1 ring-white/20"><CalendarDays className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden /></span>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold leading-4 text-white/80">{t('schedule.manageSessions.eyebrow')}</p>
            <h1 className="text-[22px] font-bold leading-7 tracking-[-0.02em]">{t('schedule.manageSessions.title')}</h1>
          </div>
        </div>
        <p className="relative mt-2.5 text-[13px] leading-5 text-white/90">{t('schedule.manageSessions.intro')}</p>
        <div className="relative mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-dp-md border border-white/15 bg-white/10 px-3.5 py-2.5">
            <p className="text-[22px] font-bold leading-7 tabular-nums">{visibleSessions.length}</p>
            <p className="text-[12px] font-medium text-white/80">{t('schedule.manageSessions.weeklySessions')}</p>
          </div>
          <div className="rounded-dp-md border border-white/15 bg-white/10 px-3.5 py-2.5">
            <p className="text-[22px] font-bold leading-7 tabular-nums">{Math.floor(totalMinutes / 60)}h{totalMinutes % 60 ? ' ' + (totalMinutes % 60) + 'm' : ''}</p>
            <p className="text-[12px] font-medium text-white/80">{t('schedule.manageSessions.plannedHours')}</p>
          </div>
        </div>
      </section>

      {rowError && <Notice>{rowError}</Notice>}

      {chambers.length === 0 ? (
        <section className="rounded-dp-lg border border-dp-line bg-white p-6 text-center shadow-dp-rest">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-dp-lg bg-dp-tint text-dp-primary"><Building2 className="h-8 w-8" /></span>
          <h2 className="mt-4 text-[18px] font-bold text-dp-ink">{t('schedule.manageSessions.noChambers.title')}</h2>
          <p className="mt-1.5 text-[13px] leading-5 text-dp-muted">{t('schedule.manageSessions.noChambers.body')}</p>
          <Link href="/doctor/chambers?tab=chamber" className="dp-press mt-4 inline-flex min-h-11 items-center gap-2 rounded-dp-sm bg-dp-action px-5 text-[14px] font-bold text-white shadow-dp-raised">{t('schedule.manageSessions.noChambers.cta')}</Link>
        </section>
      ) : (
        <>
          <div className="flex items-start justify-between gap-3 px-1">
            <div>
              <h2 className="text-[17px] font-bold text-dp-ink">{t('schedule.manageSessions.weekAtGlance')}</h2>
              <p className="mt-0.5 text-[12px] leading-5 text-dp-muted">{t('schedule.manageSessions.weekAtGlanceBody')}</p>
            </div>
            <button type="button" onClick={() => { openSheet(chambers[0]!.id, null, 1); setSelectedDays([]); }} className="dp-press mt-0.5 min-h-11 shrink-0 rounded-dp-sm border border-dp-line bg-white px-3.5 text-[13px] font-bold text-dp-primary transition-colors hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action">
              {t('schedule.manageSessions.bulkApply')}
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {dayGroups.map((group, gi) => (
              <section key={group.key} className="animate-dp-rise overflow-hidden rounded-dp-lg border border-dp-line bg-white shadow-dp-rest motion-reduce:animate-none" style={{ animationDelay: `${Math.min(gi, 6) * 40}ms` }}>
                <div className="flex items-center justify-between gap-3 border-b border-dp-line bg-dp-wash px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className={'flex h-10 w-10 items-center justify-center rounded-dp-sm text-[13px] font-bold ' + (group.rows.length ? 'bg-dp-tint text-dp-primary' : 'bg-white text-dp-muted ring-1 ring-dp-line')}>
                      {t(`chambers.dayShort.${group.key}`)}
                    </span>
                    <div>
                      <h3 className="text-[14px] font-bold text-dp-ink">{dayName(group.weekday)}</h3>
                      <p className="text-[12px] text-dp-muted">{group.rows.length ? t('schedule.manageSessions.sessionsOnDay', { count: group.rows.length }) : t('schedule.manageSessions.dayEmpty')}</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => openSheet(chambers[0]!.id, null, group.weekday)} className="dp-press flex min-h-11 items-center gap-1 rounded-dp-sm bg-dp-tint px-3 text-[13px] font-bold text-dp-action-dark transition-colors hover:bg-dp-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action">
                    <Plus className="h-4 w-4" />{t('schedule.manageSessions.add')}
                  </button>
                </div>

                {group.rows.length ? (
                  <div className="space-y-2 p-3">
                    {group.rows.map((s) => {
                      const chamber = chamberById.get(s.chamber_id);
                      return (
                        <article key={s.id} className="flex items-center gap-2.5 rounded-dp-md border border-dp-line bg-white py-3 pl-3.5 pr-3">
                          <div className="min-w-0 flex-1">
                            <p className="whitespace-nowrap text-[15px] font-bold tabular-nums text-dp-ink">{rangeText(s)}</p>
                            {validityLabel(s) && <p className="mt-0.5 text-[12px] font-medium text-dp-muted">{validityLabel(s)}</p>}
                            <p className="mt-0.5 flex items-start gap-1 text-[13px] leading-5 text-dp-muted">
                              <MapPin className="mt-[3px] h-3.5 w-3.5 shrink-0" aria-hidden />
                              <span className="min-w-0 line-clamp-2 [overflow-wrap:anywhere]">{chamber?.name ?? '—'}</span>
                              {chamber && !chamber.active && <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-slate-100 px-2 text-[11px] font-semibold leading-none text-slate-600">{t('chambers.hiddenTag')}</span>}
                            </p>
                          </div>
                          <button type="button" onClick={() => openSheet(s.chamber_id, s)} aria-label={t('schedule.manageSessions.edit', { day: dayName(s.weekday), time: rangeText(s) })} className="dp-press flex h-11 w-11 shrink-0 items-center justify-center rounded-dp-sm border border-dp-line bg-white text-dp-primary transition-colors hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => { setRowError(null); setConfirmId(s.id); }} aria-label={t('schedule.manageSessions.remove', { day: dayName(s.weekday), time: rangeText(s) })} className="dp-press flex h-11 w-11 shrink-0 items-center justify-center rounded-dp-sm border border-rose-100 bg-white text-rose-600 transition-colors hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="px-4 py-4 text-center">
                    <p className="text-[13px] text-dp-muted">{t('schedule.manageSessions.noSessions')}</p>
                  </div>
                )}

                {confirmId && group.rows.some((s) => s.id === confirmId) && (
                  <div className="mx-3 mb-3 animate-dp-fade rounded-dp-md border border-rose-100 bg-rose-50 p-3">
                    <p className="text-[12px] font-semibold text-rose-900">{t('schedule.manageSessions.confirmDelete')}</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={busy} onClick={() => setConfirmId(null)} className="min-h-10 flex-1 dp-press rounded-dp-sm border border-rose-200 bg-white text-[13px] font-bold text-rose-800">{t('schedule.manageSessions.cancel')}</button>
                      <button type="button" disabled={busy} onClick={() => remove(confirmId)} className="min-h-10 flex-1 dp-press rounded-dp-sm bg-rose-600 text-[13px] font-bold text-white">{t('schedule.manageSessions.confirmYes')}</button>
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
          <div className="rounded-dp-md bg-dp-wash p-3">
            <p className="text-[12px] font-semibold text-dp-muted">{t(sheet?.session ? 'schedule.manageSessions.selectedDay' : 'schedule.manageSessions.selectDays')}</p>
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
                    className={'dp-press min-h-11 flex-1 rounded-dp-sm text-[12px] font-bold transition-colors duration-200 ' + (selected ? 'bg-dp-action text-white shadow-dp-rest' : 'bg-white text-dp-body ring-1 ring-dp-line')}
                  >
                    {t(`chambers.dayShort.${d}`)}
                  </button>
                );
              })}
            </div>
            {!sheet?.session && (
              <div className="mt-2 rounded-dp-sm bg-white px-3 py-2">
                <p className="text-[12px] font-semibold text-dp-body">{t('schedule.manageSessions.selectedDaysCount', { count: selectedDays.length })}</p>
                <p className="mt-1 text-[12px] leading-4 text-dp-muted">{t('schedule.manageSessions.bulkAtomicHint')}</p>
              </div>
            )}
          </div>

          <div className="rounded-dp-md border border-dp-line bg-dp-wash p-3">
            <p className="text-[12px] font-semibold text-dp-muted">{t('schedule.manageSessions.validity')}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {([
                ['ongoing', t('schedule.manageSessions.validityOngoing'), !validFrom && !validTo],
                ['month', t('schedule.manageSessions.validityThisMonth'), validFrom === todayKey && validTo === monthEndKey()],
                ['season', t('schedule.manageSessions.validitySeason'), validFrom === todayKey && validTo === seasonEndKey()],
              ] as const).map(([preset, label, active]) => (
                <button key={preset} type="button" aria-pressed={active} onClick={() => applyValidityPreset(preset)} className={'dp-press min-h-9 rounded-dp-sm px-3 text-[12px] font-bold transition-colors duration-200 ' + (active ? 'bg-dp-action text-white shadow-dp-rest' : 'bg-white text-dp-body ring-1 ring-dp-line')}>
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1.5 block text-[12px] font-bold text-dp-body">{t('schedule.manageSessions.validityFrom')}</span>
                <input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} className={TIME_INPUT + ' border-dp-line'} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[12px] font-bold text-dp-body">{t('schedule.manageSessions.validityTo')}</span>
                <input type="date" value={validTo} min={validFrom || undefined} onChange={(e) => setValidTo(e.target.value)} className={TIME_INPUT + ' border-dp-line'} />
              </label>
            </div>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-[12px] font-bold text-dp-body">{t('schedule.manageSessions.chooseChamber')}</span>
            <select value={sheet?.chamberId ?? ''} onChange={(e) => setSheet((s) => s ? { ...s, chamberId: e.target.value } : s)} className={TIME_INPUT + ' border-dp-line'}>
              {chambers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' · ' + t('chambers.hiddenTag')}</option>)}
            </select>
          </label>

          {activeChamber && <div className="flex items-center gap-2 rounded-dp-sm bg-dp-wash px-3 py-2 text-[13px] text-dp-body"><Building2 className="h-4 w-4 text-dp-primary" />{activeChamber.name}<span className="ml-auto text-[12px]">{activeChamber.active ? t('chambers.publicBadge') : t('chambers.hiddenTag')}</span></div>}
          {error && <p role="alert" className="rounded-dp-sm bg-rose-50 px-3 py-2.5 text-[13px] leading-5 text-rose-800">{error}</p>}

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-bold text-dp-body">{t('schedule.manageSessions.start')}</span>
              <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className={TIME_INPUT + ' border-dp-line'} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-bold text-dp-body">{t('schedule.manageSessions.end')}</span>
              <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={TIME_INPUT + ' border-dp-line'} />
            </label>
          </div>

          <div className="rounded-dp-sm border border-dp-line bg-dp-wash px-3 py-2.5 text-[12px] leading-5 text-dp-muted">
            <Check className="mr-1 inline h-3.5 w-3.5 text-life-600" />{t('schedule.manageSessions.overlapHint')}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onClick={closeSheet} disabled={busy} className="dp-press min-h-12 rounded-dp-md border border-dp-line bg-white text-[14px] font-bold text-dp-body disabled:opacity-50">{t('schedule.manageSessions.cancel')}</button>
            <button type="button" onClick={save} disabled={busy || (!sheet?.session && selectedDays.length === 0)} className="dp-press min-h-12 rounded-dp-md bg-dp-action text-[14px] font-bold text-white shadow-dp-raised disabled:opacity-60">{busy ? t('schedule.manageSessions.saving') : sheet?.session ? t('schedule.manageSessions.save') : t('schedule.manageSessions.saveDays', { count: selectedDays.length })}</button>
          </div>
        </div>
      </BottomSheet>
    </main>
  );
}
