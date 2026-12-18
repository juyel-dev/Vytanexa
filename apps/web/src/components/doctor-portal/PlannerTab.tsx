'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarPlus, ChevronRight, MapPin, Repeat, X } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { PlannerCalendar } from '@/components/doctor-portal/PlannerCalendar';
import { DatePickerSheet } from '@/components/doctor-portal/DatePickerSheet';
import { DayChangeSheet, type DaySheetState } from '@/components/doctor-portal/DayChangeSheet';
import { useResolvedLocale } from '@/lib/i18n-client';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { DAYS } from '@/lib/doctor-edit';
import { addDays, formatMinutes, istNow, weekdayKey, weekdayOf } from '@/lib/ist-time';
import { dayEditChamberOptions } from '@/lib/day-change-chambers';
import { isExtraSession, resolveDay, validityFromInput, validityToInput, validityToDate, type ExceptionRow, type SessionRow } from '@/lib/doctor-schedule';
import {
  MAX_PLANNER_DATES, activeRoutines, addDatesWithinLimit, dayMarks, defaultExtraTimes, groupPlannedChanges, monthKeyOf, repeatWeekdays, stopRoutineAction, upcomingChanges,
  validatePlannerForm, type PlannedChange,
} from '@/lib/planner';
import { sessionRpcError } from '@/lib/session-manage';

type ChamberInfo = { name: string; address: string; active: boolean };
type Props = {
  todayKey: string;
  startKey: string;
  dayCount: number;
  sessions: SessionRow[];
  exceptions: ExceptionRow[];
  chambers: Record<string, ChamberInfo>;
  chamberColors: Record<string, string>;
  onAddChamber: () => void;
};

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action';
const INPUT = 'h-12 w-full rounded-dp-sm border border-dp-line bg-white px-3 text-[15px] text-dp-ink ' + FOCUS;
const TICK_MS = 30_000;

/**
 * Doctor Mode → Chamber → Planner. Date first: pick one or many dates on a
 * calendar, add a session to them (once, or repeating every week), and see
 * every date-specific plan and repeating routine in one place.
 */
export function PlannerTab({ todayKey, startKey, dayCount, sessions, exceptions, chambers, chamberColors, onAddChamber }: Props) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const locale = useResolvedLocale();
  const dateLocale = locale === 'bn' ? 'bn-IN' : locale === 'hi' ? 'hi-IN' : 'en-IN';

  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);
  const ist = now ? istNow(now) : null;
  const liveToday = ist?.dateKey ?? todayKey;
  const nowMin = ist ? ist.minutes : 0;
  const lastKey = addDays(startKey, dayCount - 1);

  const [month, setMonth] = useState(monthKeyOf(todayKey));
  const [selected, setSelected] = useState<string[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [daySheet, setDaySheet] = useState<DaySheetState | null>(null);
  const [stopId, setStopId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // add form
  const [chamberId, setChamberId] = useState('');
  const [start, setStart] = useState('10:00');
  const [end, setEnd] = useState('13:00');
  const [note, setNote] = useState('');
  const [repeat, setRepeat] = useState<'once' | 'weekly'>('once');
  const [repeatUntil, setRepeatUntil] = useState('');
  const [untilOpen, setUntilOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chamberOptions = useMemo(() => dayEditChamberOptions(chambers), [chambers]);
  const keys = useMemo(() => {
    const out: string[] = [];
    for (let k = liveToday; k <= lastKey; k = addDays(k, 1)) out.push(k);
    return out;
  }, [liveToday, lastKey]);
  const marks = useMemo(() => dayMarks(sessions, exceptions, keys, liveToday), [sessions, exceptions, keys, liveToday]);
  const changes = useMemo(() => upcomingChanges(exceptions, sessions, liveToday), [exceptions, sessions, liveToday]);
  const entries = useMemo(() => groupPlannedChanges(changes), [changes]);
  const routines = useMemo(() => activeRoutines(sessions, liveToday), [sessions, liveToday]);

  const fmt = useMemo(() => ({
    chip: new Intl.DateTimeFormat(dateLocale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }),
    full: new Intl.DateTimeFormat(dateLocale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }),
    short: new Intl.DateTimeFormat(dateLocale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
  }), [dateLocale]);
  const at = (key: string) => new Date(`${key}T00:00:00Z`);
  const range = (a: number, b: number) => `${formatClock(formatMinutes(a))} – ${formatClock(formatMinutes(b))}`;
  const dayName = (weekday: number) => t(`days.${DAYS[weekday - 1]!}`);

  const toggle = (key: string) => setSelected((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : addDatesWithinLimit(cur, [key])));
  const toggleWeekday = (_weekday: number, dateKeys: string[]) =>
    setSelected((cur) => {
      const all = dateKeys.every((k) => cur.includes(k));
      return all ? cur.filter((k) => !dateKeys.includes(k)) : addDatesWithinLimit(cur, dateKeys);
    });

  const openAdd = () => {
    const first = selected[0]!;
    const times = defaultExtraTimes(first, liveToday, nowMin);
    setStart(times.start);
    setEnd(times.end);
    setChamberId((chamberOptions.find((c) => c.active) ?? chamberOptions[0])?.id ?? '');
    setNote('');
    setRepeat('once');
    setRepeatUntil('');
    setError(null);
    setAddOpen(true);
  };

  const wording = (e: ReturnType<typeof sessionRpcError>): string => {
    switch (e.kind) {
      case 'overlap':
        return e.clash
          ? e.clash.date
            ? t('planner.err.overlapDate', { date: fmt.full.format(at(e.clash.date)), chamber: e.clash.chamber, start: formatClock(e.clash.start), end: formatClock(e.clash.end) })
            : t('schedule.manageSessions.err.overlap', { chamber: e.clash.chamber, start: formatClock(e.clash.start), end: formatClock(e.clash.end) })
          : t('schedule.manageSessions.err.overlapUnknown');
      case 'timeRange': return t('schedule.manageSessions.err.timeRange');
      case 'dateRange': return t('schedule.manageSessions.err.dateRange');
      case 'timeInPast': return t('planner.err.past');
      case 'sessionOver': return t('schedule.day.err.sessionOver');
      case 'tooMany': return t('schedule.manageSessions.err.tooMany');
      case 'tooManyChanges': return t('schedule.day.err.tooManyChanges');
      case 'invalidDate': return t('schedule.day.err.invalidDate');
      case 'invalidDates': return t('schedule.day.err.invalidDates');
      case 'gone': return t('schedule.manageSessions.err.gone');
      case 'signedOut': return t('editErrors.signedOut');
      default: return t('editErrors.generic');
    }
  };

  const save = async () => {
    if (busy) return;
    const problem = validatePlannerForm({ dates: selected, start, end, todayKey: liveToday, nowMin, repeat, repeatUntil });
    if (problem || !chamberId) {
      setError(problem === 'timeRange' ? t('schedule.manageSessions.err.timeRange') : problem ? t(`planner.err.${problem}`) : t('schedule.manageSessions.err.gone'));
      return;
    }
    setBusy(true);
    setError(null);
    const client = createClient();
    const trimmed = note.trim() === '' ? null : note.trim();
    const { error: rpcError } = repeat === 'once'
      ? await client.rpc('doctor_add_extra_sessions', { p_dates: selected, p_chamber_id: chamberId, p_start: start, p_end: end, p_note: trimmed })
      : await client.rpc('doctor_save_sessions_bulk', {
          p_chamber_id: chamberId,
          p_weekdays: repeatWeekdays(selected),
          p_start: start,
          p_end: end,
          p_effective_from: selected[0]!,
          p_effective_to: validityToDate(repeatUntil),
        });
    setBusy(false);
    if (rpcError) { setError(wording(sessionRpcError(rpcError))); return; }
    setAddOpen(false);
    setSelected([]);
    router.refresh();
  };

  const stopRoutine = async (s: SessionRow) => {
    if (busy) return;
    setBusy(true);
    setRowError(null);
    const client = createClient();
    const action = stopRoutineAction(s, liveToday);
    const { error: rpcError } = action.kind === 'delete'
      ? await client.rpc('doctor_delete_session', { p_session_id: s.id })
      : await client.rpc('doctor_save_session', {
          p_session_id: s.id,
          p_chamber_id: s.chamber_id,
          p_weekday: s.weekday,
          p_start: formatMinutes(s.start_min),
          p_end: formatMinutes(s.end_min),
          p_effective_from: s.effective_from || '1900-01-01',
          p_effective_to: action.to,
        });
    setBusy(false);
    if (rpcError) { setRowError(wording(sessionRpcError(rpcError))); return; }
    setStopId(null);
    router.refresh();
  };

  const openChange = (c: PlannedChange) => {
    const item = resolveDay(sessions, exceptions, c.date).find((i) => i.exceptionId === c.id);
    if (!item) return;
    setDaySheet({ kind: 'item', item, dateKey: c.date, dateLabel: fmt.full.format(at(c.date)) });
  };
  const isOver = (c: PlannedChange) => c.date === liveToday && (c.endMin ?? c.usualEndMin ?? 0) <= nowMin;

  const validityLabel = (s: SessionRow) => {
    const from = validityFromInput(s.effective_from);
    const to = validityToInput(s.effective_to);
    if (from && to) return `${fmt.short.format(at(from))} – ${fmt.short.format(at(to))}`;
    if (from) return t('schedule.manageSessions.validityFromDate', { date: fmt.short.format(at(from)) });
    if (to) return t('schedule.manageSessions.validityUntil', { date: fmt.short.format(at(to)) });
    return '';
  };

  const noChambers = chamberOptions.length === 0;
  const chipDates = selected.slice(0, 5);

  return (
    <section className="flex flex-col gap-4">
      {/* Calendar */}
      <div className="rounded-dp-lg border border-dp-line bg-white p-3 shadow-dp-rest">
        <div className="flex items-baseline justify-between gap-3 px-1 pb-1">
          <h2 className="text-[16px] font-bold text-dp-ink">{t('planner.title')}</h2>
          <span className="flex items-center gap-3 text-[11px] font-medium text-dp-muted">
            <span className="flex items-center gap-1"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-life-600" />{t('planner.legendSessions')}</span>
            <span className="flex items-center gap-1"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-amber-500" />{t('planner.legendChange')}</span>
          </span>
        </div>
        <PlannerCalendar
          month={month}
          onMonthChange={setMonth}
          minKey={liveToday}
          maxKey={lastKey}
          todayKey={liveToday}
          selected={selected}
          onToggle={toggle}
          onToggleWeekday={toggleWeekday}
          marks={marks}
          dateLocale={dateLocale}
        />
        <p className="mt-2 px-1 text-[12px] leading-4 text-dp-muted">{selected.length >= MAX_PLANNER_DATES ? t('planner.maxDates', { count: MAX_PLANNER_DATES }) : t('planner.hint')}</p>
      </div>

      {/* Selection → add */}
      {noChambers ? (
        <div className="flex items-center justify-between gap-3 rounded-dp-md border border-dashed border-dp-line bg-white p-3.5">
          <p className="text-[13px] leading-5 text-dp-body">{t('schedule.needChamber')}</p>
          <button type="button" onClick={onAddChamber} className={'dp-press min-h-10 shrink-0 rounded-dp-sm bg-dp-action px-3.5 text-[13px] font-bold text-white ' + FOCUS}>{t('schedule.needChamberCta')}</button>
        </div>
      ) : (
        <div className="rounded-dp-lg border border-dp-line bg-white p-3.5 shadow-dp-rest">
          {selected.length === 0 ? (
            <p className="text-center text-[13px] text-dp-muted">{t('planner.noneSelected')}</p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[14px] font-bold text-dp-ink">{selected.length === 1 ? t('planner.selectedOne') : t('planner.selectedMany', { count: selected.length })}</p>
                <button type="button" onClick={() => setSelected([])} className={'dp-press flex min-h-9 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold text-dp-primary hover:bg-dp-wash ' + FOCUS}>
                  <X className="h-3.5 w-3.5" aria-hidden />{t('planner.clear')}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {chipDates.map((k) => <span key={k} className="inline-flex h-7 items-center rounded-full bg-dp-tint px-2.5 text-[12px] font-semibold text-dp-ink">{fmt.chip.format(at(k))}</span>)}
                {selected.length > chipDates.length && <span className="inline-flex h-7 items-center rounded-full bg-dp-wash px-2.5 text-[12px] font-semibold text-dp-muted">+{selected.length - chipDates.length}</span>}
              </div>
              <button type="button" onClick={openAdd} className={'dp-press mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-dp-md bg-dp-action text-[15px] font-bold text-white shadow-dp-raised ' + FOCUS}>
                <CalendarPlus className="h-5 w-5" aria-hidden />
                {selected.length === 1 ? t('planner.addOne') : t('planner.addMany', { count: selected.length })}
              </button>
            </>
          )}
        </div>
      )}

      {rowError && <p role="alert" className="rounded-dp-sm bg-rose-50 px-3 py-2.5 text-[13px] leading-5 text-rose-800">{rowError}</p>}

      {/* Date-specific plans: extras, cancellations, one-day changes */}
      <div>
        <h3 className="px-1 text-[15px] font-bold text-dp-ink">{t('planner.planned.title')}</h3>
        {changes.length === 0 ? (
          <p className="mt-2 rounded-dp-md border border-dashed border-dp-line bg-white px-4 py-5 text-center text-[13px] leading-5 text-dp-muted">{t('planner.planned.empty')}</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {entries.map((entry) => {
              if (entry.kind === 'group') {
                const first = entry.changes[0]!;
                const gcolor = (first.chamberId && chamberColors[first.chamberId]) || '#0CAF74';
                return (
                  <li key={entry.key} className="rounded-dp-md border border-dp-line bg-white p-3.5 shadow-dp-rest">
                    <div className="flex gap-3">
                      <span aria-hidden className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: gcolor }} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-dp-muted">{t('planner.planned.groupDates', { count: entry.changes.length })}</span>
                        </div>
                        <p className="mt-0.5 text-[16px] font-bold tabular-nums text-dp-ink">{range(first.startMin ?? 0, first.endMin ?? 0)}</p>
                        <p className="mt-0.5 flex items-start gap-1 text-[13px] leading-5 text-dp-muted">
                          <MapPin className="mt-[3px] h-3.5 w-3.5 shrink-0" aria-hidden />
                          <span className="min-w-0 [overflow-wrap:anywhere]">{(first.chamberId && chambers[first.chamberId]?.name) || '—'}</span>
                        </p>
                        {first.note && <p className="mt-0.5 text-[12px] italic text-dp-muted">“{first.note}”</p>}
                        <p className="mt-2 text-[12px] text-dp-muted">{t('planner.planned.groupHint')}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {entry.changes.map((gc) => {
                            const done = isOver(gc);
                            return (
                              <button key={gc.id} type="button" disabled={done} onClick={() => openChange(gc)} aria-label={t('planner.planned.openAria', { date: fmt.full.format(at(gc.date)), time: range(gc.startMin ?? 0, gc.endMin ?? 0) })} className={'dp-press inline-flex min-h-10 items-center rounded-full bg-dp-tint px-3 text-[13px] font-semibold text-dp-ink transition-colors hover:bg-dp-wash disabled:opacity-50 ' + FOCUS}>
                                {fmt.chip.format(at(gc.date))}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              }
              const c = entry.change;
              const cid = c.chamberId ?? c.usualChamberId;
              const color = (cid && chamberColors[cid]) || '#0CAF74';
              const over = isOver(c);
              const timeText = c.kind === 'cancel' ? range(c.usualStartMin ?? 0, c.usualEndMin ?? 0) : range(c.startMin ?? 0, c.endMin ?? 0);
              // Only today's additions are "extra"; a session added for a later date is just part of that day.
              const chip = c.kind === 'add' ? (isExtraSession('added', c.date, liveToday) ? { label: t('schedule.extra'), cls: 'bg-amber-100 text-amber-900' } : null)
                : c.kind === 'cancel' ? { label: t('schedule.status.cancelled'), cls: 'bg-rose-100 text-rose-800' }
                : { label: t('schedule.changed'), cls: 'bg-blue-50 text-blue-800' };
              const body = (
                <>
                  <span aria-hidden className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-dp-muted">{fmt.full.format(at(c.date))}</span>
                      {chip && <span className={'inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[12px] font-semibold leading-none ' + chip.cls}>{chip.label}</span>}
                    </span>
                    <span className={'mt-0.5 block text-[16px] font-bold tabular-nums text-dp-ink ' + (c.kind === 'cancel' ? 'text-rose-700 line-through decoration-rose-400/70' : '')}>{timeText}</span>
                    <span className="mt-0.5 flex items-start gap-1 text-[13px] leading-5 text-dp-muted">
                      <MapPin className="mt-[3px] h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span className="min-w-0 [overflow-wrap:anywhere]">{(cid && chambers[cid]?.name) || '—'}</span>
                    </span>
                    {c.kind === 'change' && c.usualStartMin != null && c.usualEndMin != null && (
                      <span className="mt-0.5 block text-[12px] text-dp-primary">{t('schedule.usually', { time: range(c.usualStartMin, c.usualEndMin) })}</span>
                    )}
                    {c.note && <span className="mt-0.5 block text-[12px] italic text-dp-muted">“{c.note}”</span>}
                  </span>
                  {!over && <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-dp-muted" aria-hidden />}
                </>
              );
              return (
                <li key={c.id}>
                  {over ? (
                    <div className="flex gap-3 rounded-dp-md border border-dp-line bg-dp-wash p-3.5 opacity-75">{body}</div>
                  ) : (
                    <button type="button" onClick={() => openChange(c)} aria-label={t('planner.planned.openAria', { date: fmt.full.format(at(c.date)), time: timeText })} className={'dp-press flex w-full gap-3 rounded-dp-md border border-dp-line bg-white p-3.5 text-left shadow-dp-rest transition-shadow hover:shadow-dp-raised ' + FOCUS}>{body}</button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Repeating routines */}
      <div>
        <h3 className="px-1 text-[15px] font-bold text-dp-ink">{t('planner.routines.title')}</h3>
        {routines.length === 0 ? (
          <p className="mt-2 rounded-dp-md border border-dashed border-dp-line bg-white px-4 py-5 text-center text-[13px] leading-5 text-dp-muted">{t('planner.routines.empty')}</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {routines.map((s) => {
              const ch = chambers[s.chamber_id];
              const validity = validityLabel(s);
              return (
                <li key={s.id} className="rounded-dp-md border border-dp-line bg-white p-3.5 shadow-dp-rest">
                  <div className="flex items-start gap-3">
                    <span aria-hidden className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-dp-sm bg-dp-tint text-dp-primary"><Repeat className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-bold text-dp-ink">{t('planner.routines.every', { day: dayName(s.weekday) })}</p>
                      <p className="whitespace-nowrap text-[16px] font-bold tabular-nums text-dp-ink">{range(s.start_min, s.end_min)}</p>
                      <p className="mt-0.5 flex items-start gap-1 text-[13px] leading-5 text-dp-muted">
                        <MapPin className="mt-[3px] h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span className="min-w-0 [overflow-wrap:anywhere]">{ch?.name ?? '—'}</span>
                        {ch && !ch.active && <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-neutral-100 px-2 text-[11px] font-semibold leading-none text-neutral-600">{t('chambers.hiddenTag')}</span>}
                      </p>
                      {validity && <p className="mt-0.5 text-[12px] font-medium text-dp-muted">{validity}</p>}
                    </div>
                  </div>
                  {stopId !== s.id && (
                    <div className="mt-2 flex justify-end">
                      <button type="button" onClick={() => { setRowError(null); setStopId(s.id); }} className={'dp-press min-h-10 rounded-dp-sm border border-rose-100 px-3 text-[13px] font-bold text-rose-700 hover:bg-rose-50 ' + FOCUS}>{t('planner.routines.stop')}</button>
                    </div>
                  )}
                  {stopId === s.id && (
                    <div className="mt-3 animate-dp-fade rounded-dp-sm border border-rose-100 bg-rose-50 p-3">
                      <p className="text-[12px] font-semibold text-rose-900">{t('planner.routines.stopConfirm')}</p>
                      <div className="mt-2 flex gap-2">
                        <button type="button" disabled={busy} onClick={() => setStopId(null)} className="dp-press min-h-10 flex-1 rounded-dp-sm border border-rose-200 bg-white text-[13px] font-bold text-rose-800">{t('planner.routines.keep')}</button>
                        <button type="button" disabled={busy} onClick={() => stopRoutine(s)} className="dp-press min-h-10 flex-1 rounded-dp-sm bg-rose-600 text-[13px] font-bold text-white disabled:opacity-60">{t('planner.routines.stopYes')}</button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Add sheet */}
      <BottomSheet open={addOpen} onClose={() => { if (!busy) setAddOpen(false); }} title={t('planner.sheet.title')}>
        <div className="flex flex-col gap-4 px-4 pb-5">
          <div className="rounded-dp-md bg-dp-wash p-3">
            <p className="text-[12px] font-semibold text-dp-muted">{t('planner.sheet.dates')}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {chipDates.map((k) => <span key={k} className="inline-flex h-7 items-center rounded-full bg-white px-2.5 text-[12px] font-semibold text-dp-ink ring-1 ring-dp-line">{fmt.chip.format(at(k))}</span>)}
              {selected.length > chipDates.length && <span className="inline-flex h-7 items-center rounded-full bg-white px-2.5 text-[12px] font-semibold text-dp-muted ring-1 ring-dp-line">+{selected.length - chipDates.length}</span>}
            </div>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-[12px] font-bold text-dp-body">{t('schedule.day.chamber')}</span>
            <select value={chamberId} onChange={(e) => setChamberId(e.target.value)} className={INPUT}>
              {chamberOptions.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' · ' + t('chambers.hiddenTag')}</option>)}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-bold text-dp-body">{t('schedule.manageSessions.start')}</span>
              <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className={INPUT} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-bold text-dp-body">{t('schedule.manageSessions.end')}</span>
              <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={INPUT} />
            </label>
          </div>

          <div>
            <p className="mb-1.5 text-[12px] font-bold text-dp-body">{t('planner.repeat.label')}</p>
            <div className="grid grid-cols-2 gap-1.5 rounded-dp-md bg-dp-wash p-1" role="group" aria-label={t('planner.repeat.label')}>
              {(['once', 'weekly'] as const).map((value) => (
                <button key={value} type="button" aria-pressed={repeat === value} onClick={() => setRepeat(value)} className={'dp-press min-h-10 rounded-dp-sm text-[13px] font-bold transition-colors duration-200 ' + FOCUS + ' ' + (repeat === value ? 'bg-white text-dp-action-dark shadow-dp-rest' : 'text-dp-muted')}>
                  {t(`planner.repeat.${value}`)}
                </button>
              ))}
            </div>
            {repeat === 'weekly' && (
              <div className="mt-2.5 animate-dp-fade">
                <p className="text-[12px] leading-4 text-dp-muted">
                  {t('planner.repeat.summary', { days: repeatWeekdays(selected).map(dayName).join(', '), date: fmt.short.format(at(selected[0] ?? liveToday)) })}
                </p>
                <p className="mb-1.5 mt-2 text-[12px] font-bold text-dp-body">{t('planner.repeat.until')}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setUntilOpen(true)} className={INPUT + ' flex-1 text-left ' + (repeatUntil ? 'text-dp-ink' : 'text-dp-muted')}>
                    {repeatUntil ? fmt.short.format(at(repeatUntil)) : t('planner.repeat.pickEnd')}
                  </button>
                  {repeatUntil && (
                    <button type="button" aria-label={t('planner.repeat.clearEnd')} onClick={() => setRepeatUntil('')} className={'dp-press flex h-12 w-12 shrink-0 items-center justify-center rounded-dp-sm border border-dp-line bg-white text-dp-muted hover:bg-dp-wash ' + FOCUS}>
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                </div>
                <DatePickerSheet
                  open={untilOpen}
                  onClose={() => setUntilOpen(false)}
                  onPick={setRepeatUntil}
                  value={repeatUntil}
                  monthHint={selected[0] ?? liveToday}
                  minKey={selected[0] ?? liveToday}
                  maxKey={addDays(liveToday, 730)}
                  todayKey={liveToday}
                  dateLocale={dateLocale}
                />
                <p className="mt-1 text-[12px] text-dp-muted">{t('planner.repeat.noEnd')}</p>
              </div>
            )}
          </div>

          {repeat === 'once' && (
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-bold text-dp-body">{t('schedule.day.note')}</span>
              <input type="text" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={t('schedule.day.notePlaceholder')} className={INPUT} />
            </label>
          )}

          {error && <p role="alert" className="rounded-dp-sm bg-rose-50 px-3 py-2.5 text-[13px] leading-5 text-rose-800">{error}</p>}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onClick={() => setAddOpen(false)} disabled={busy} className="dp-press min-h-12 rounded-dp-md border border-dp-line bg-white text-[14px] font-bold text-dp-body disabled:opacity-50">{t('schedule.manageSessions.cancel')}</button>
            <button type="button" onClick={save} disabled={busy} className="dp-press min-h-12 rounded-dp-md bg-dp-action text-[14px] font-bold text-white shadow-dp-raised disabled:opacity-60">{busy ? t('schedule.manageSessions.saving') : t('schedule.manageSessions.save')}</button>
          </div>
        </div>
      </BottomSheet>

      <DayChangeSheet
        state={daySheet}
        chambers={chamberOptions}
        onClose={() => setDaySheet(null)}
        onDone={() => { setDaySheet(null); router.refresh(); }}
      />
    </section>
  );
}
