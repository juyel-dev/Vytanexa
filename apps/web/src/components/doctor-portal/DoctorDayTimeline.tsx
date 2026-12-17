'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, MapPin, Plus, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { useResolvedLocale } from '@/lib/i18n-client';
import { DatePickerSheet } from '@/components/doctor-portal/DatePickerSheet';
import { DayChangeSheet, type DaySheetState } from '@/components/doctor-portal/DayChangeSheet';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { formatAddress } from '@/lib/address-format';
import { dayEditChamberOptions } from '@/lib/day-change-chambers';
import { dayMarks } from '@/lib/planner';
import { addDays, formatMinutes, istNow, parseHHMM } from '@/lib/ist-time';
import {
  NO_FILTERS,
  filterDayItems,
  hasActiveFilters,
  resolveSelectedKey,
  selectionFor,
  type StatusFilter,
} from '@/lib/schedule-view';
import { TodayStatusCard } from '@/components/doctor-portal/TodayStatusCard';
import { remainingToday, type DayStatus } from '@/lib/day-status';
import {
  resolveDay,
  statusOf,
  travelWarnings,
  type DayItem,
  type ExceptionRow,
  type SessionRow,
  type SessionStatus,
} from '@/lib/doctor-schedule';

type ChamberInfo = { name: string; address: string; active: boolean };

type Props = {
  todayKey: string;
  startKey: string;
  dayCount: number;
  sessions: SessionRow[];
  exceptions: ExceptionRow[];
  chambers: Record<string, ChamberInfo>;
  chamberColors: Record<string, string>;
  dayStatus: DayStatus;
  onOpenPlanner: () => void;
  onAddChamber: () => void;
};

const TICK_MS = 30_000;
const FILTER_LABEL = 'mb-1 block text-[12px] font-semibold text-dp-muted';

/**
 * One day of sessions, chamber-first timeline: chamber name + time per row,
 * IST status and one-day-change badges inline. Tapping a row (today or later)
 * opens the same DayChangeSheet the old pager used, so cancel / change /
 * restore / add behave exactly as before. Several dates and repeating
 * sessions are planned in the Planner tab.
 */
export function DoctorDayTimeline({ todayKey, startKey, dayCount, sessions, exceptions, chambers, chamberColors, dayStatus, onOpenPlanner, onAddChamber }: Props) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [daySheet, setDaySheet] = useState<DaySheetState | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [chamberFilter, setChamberFilter] = useState('all');
  const [timeFilter, setTimeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Which way the last day change moved, so the new day slides in from that side.
  const [dir, setDir] = useState<'next' | 'prev' | null>(null);
  const locale = useResolvedLocale();
  const dateLocale = locale === 'bn' ? 'bn-IN' : locale === 'hi' ? 'hi-IN' : 'en-IN';

  // null = follow the live IST date (so Today / Tomorrow stay right across IST
  // midnight); a string is a deliberate selection that the clock never overrides.
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const liveToday = now ? istNow(now).dateKey : todayKey;
  const currentKey = resolveSelectedKey(selected, liveToday, startKey, dayCount);
  const isToday = currentKey === liveToday;
  const lastKey = addDays(startKey, dayCount - 1);
  const goTo = (key: string) => {
    if (key !== currentKey) setDir(key > currentKey ? 'next' : 'prev');
    setSelected(selectionFor(key, liveToday, startKey, dayCount));
  };
  const goBy = (delta: number) => goTo(addDays(currentKey, delta));
  const showJumpToday = currentKey !== liveToday && liveToday >= startKey && liveToday <= lastKey;

  const items = useMemo(() => resolveDay(sessions, exceptions, currentKey), [sessions, exceptions, currentKey]);
  const warnings = useMemo(() => travelWarnings(items), [items]);
  const liveCount = items.filter((i) => !i.cancelled).length;
  const pickerMarks = useMemo(() => {
    const keys: string[] = [];
    for (let k = startKey; k <= lastKey; k = addDays(k, 1)) keys.push(k);
    return dayMarks(sessions, exceptions, keys, liveToday);
  }, [sessions, exceptions, startKey, lastKey, liveToday]);

  // Doctor-side editing sees every saved chamber, hidden ones included (#282).
  const dayEditChambers = useMemo(() => dayEditChamberOptions(chambers), [chambers]);

  const chamberOptions = useMemo(
    () => Object.entries(chambers).map(([id, c]) => ({ id, name: c.name, active: c.active })),
    [chambers],
  );
  const selectedMinutes = timeFilter ? parseHHMM(timeFilter) : null;
  const filters = { chamberId: chamberFilter, timeMin: selectedMinutes, status: statusFilter };
  const { activeAtTime, visibleItems } = (() => {
    const r = filterDayItems(
      items,
      filters,
      (item) => (now ? statusOf(item, currentKey, now).kind : 'upcoming'),
      isToday,
    );
    return { activeAtTime: r.activeAtTime, visibleItems: r.visible };
  })();
  const hasFilters = hasActiveFilters(filters) || timeFilter !== '';
  const extraFilterCount = (chamberFilter !== NO_FILTERS.chamberId ? 1 : 0) + (timeFilter ? 1 : 0);
  const clearFilters = () => {
    setChamberFilter(NO_FILTERS.chamberId);
    setTimeFilter('');
    setStatusFilter(NO_FILTERS.status);
  };
  const statusChips: [StatusFilter, string][] = [
    ['all', t('schedule.filterAll')],
    ['upcoming', t('schedule.status.upcoming')],
    ['live', t('schedule.status.active')],
    ['completed', t('schedule.status.completed')],
    ['cancelled', t('schedule.status.cancelled')],
    ['changed', t('schedule.filterChanges')],
  ];

  const fmt = useMemo(
    () => ({
      weekday: new Intl.DateTimeFormat(dateLocale, { weekday: 'long', timeZone: 'UTC' }),
      full: new Intl.DateTimeFormat(dateLocale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }),
      dayMonth: new Intl.DateTimeFormat(dateLocale, { day: 'numeric', month: 'long', timeZone: 'UTC' }),
    }),
    [dateLocale],
  );
  const at = (key: string) => new Date(`${key}T00:00:00Z`);

  const relLabel = isToday
    ? t('schedule.today')
    : currentKey === addDays(liveToday, 1)
      ? t('schedule.tomorrow')
      : currentKey === addDays(liveToday, -1)
        ? t('schedule.yesterday')
        : fmt.weekday.format(at(currentKey));
  const dateLine = relLabel === fmt.weekday.format(at(currentKey)) && !isToday && currentKey !== addDays(liveToday, 1) && currentKey !== addDays(liveToday, -1)
    ? fmt.dayMonth.format(at(currentKey))
    : fmt.full.format(at(currentKey));

  const dur = (min: number) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    if (h > 0 && m > 0) return t('schedule.durHm', { h, m });
    if (h > 0) return t('schedule.durH', { h });
    return t('schedule.durM', { m });
  };

  const canChangeDay = currentKey >= liveToday;

  // ---- One-day horizontal swipe with a deliberate snap (no free multi-day scroll) ----
  const SWIPE_MIN_PX = 56;
  const drag = useRef<{ id: number; x: number; y: number; locked: boolean } | null>(null);
  const swiped = useRef(false);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const settle = () => { drag.current = null; setDragging(false); setDragX(0); };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if ((e.target as HTMLElement).closest('input, select, textarea, label')) return;
    swiped.current = false;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, locked: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.locked) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { drag.current = null; return; } // vertical scroll
      if (Math.abs(dx) < 10) return;
      d.locked = true;
      setDragging(true);
    }
    if (!reducedMotion()) setDragX(Math.max(-56, Math.min(56, dx * 0.4)));
  };
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const wasLocked = d.locked;
    settle();
    if (!wasLocked || e.type === 'pointercancel') return;
    if (Math.abs(dx) >= SWIPE_MIN_PX) {
      swiped.current = true; // swallow the click that follows a swipe
      const delta = dx < 0 ? 1 : -1;
      const target = addDays(currentKey, delta);
      if (target >= startKey && target <= lastKey) goTo(target);
    }
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'ArrowLeft' && currentKey > startKey) { e.preventDefault(); goBy(-1); }
    if (e.key === 'ArrowRight' && currentKey < lastKey) { e.preventDefault(); goBy(1); }
  };

  return (
    <section aria-label={t('schedule.pagerLabel')}>
      {/* One day at a time: swipe / drag sideways, arrows, date picker or Left/Right keys */}
      <div
        role="group"
        aria-label={t('schedule.dayPagerGroup')}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={(e) => { if (swiped.current) { e.preventDefault(); e.stopPropagation(); swiped.current = false; } }}
        style={{ touchAction: 'pan-y', transform: dragX ? `translateX(${dragX}px)` : undefined }}
        className={'overflow-x-clip rounded-dp-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action ' + (dragging ? '' : 'transition-transform duration-200 ease-out motion-reduce:transition-none')}
      >
      {/* Day navigation: < today > */}
      <div className="mt-1 flex items-start gap-2">
        <button
          type="button"
          onClick={() => goBy(-1)}
          disabled={currentKey <= startKey}
          aria-label={t('schedule.prevDay')}
          className="dp-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-dp-line bg-white text-dp-primary shadow-dp-rest transition hover:bg-dp-wash disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1 text-center" aria-live="polite">
          <div key={currentKey} className="animate-dp-fade">
            <p className="truncate text-[22px] font-bold leading-7 tracking-[-0.02em] text-dp-ink">{relLabel}</p>
            <p className="text-[13px] leading-5 text-dp-muted">{dateLine}</p>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
            {showJumpToday && (
              <button
                type="button"
                onClick={() => { setDir(liveToday > currentKey ? 'next' : 'prev'); setSelected(null); }}
                className="dp-press min-h-9 rounded-full bg-dp-action px-3 text-[12px] font-bold text-white shadow-dp-rest transition hover:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action focus-visible:ring-offset-1"
              >
                {t('schedule.jumpToday')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              aria-haspopup="dialog"
              className="dp-press flex min-h-9 items-center gap-1.5 rounded-full border border-dp-line bg-white px-3 text-[12px] font-bold text-dp-primary transition hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
            >
              <CalendarDays className="h-4 w-4" aria-hidden />
              {t('schedule.chooseDate')}
            </button>
            <span className="inline-flex min-h-9 items-center rounded-full bg-dp-tint px-3 text-[12px] font-semibold text-dp-ink">
              {liveCount === 0 ? t('schedule.sessionsNone') : liveCount === 1 ? t('schedule.sessionsOne') : t('schedule.sessionsMany', { count: liveCount })}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => goBy(1)}
          disabled={currentKey >= lastKey}
          aria-label={t('schedule.nextDay')}
          className="dp-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-dp-line bg-white text-dp-primary shadow-dp-rest transition hover:bg-dp-wash disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
        >
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>

      {isToday && (
        <TodayStatusCard status={dayStatus} remaining={remainingToday(items, istNow(now ?? new Date()).minutes)} onChanged={() => router.refresh()} />
      )}

      {/* Filters: status chips scroll sideways; chamber + time live behind one toggle */}
      <div className="mt-4">
        <div className="flex items-center gap-2">
          <div
            className="flex min-w-0 flex-1 snap-x gap-1.5 overflow-x-auto py-1 pr-6 [mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label={t('schedule.findAvailability')}
          >
            {statusChips.map(([value, label]) => {
              const active = statusFilter === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(value)}
                  className={
                    'dp-press min-h-9 shrink-0 snap-start whitespace-nowrap rounded-full px-3.5 text-[12px] font-bold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action ' +
                    (active ? 'bg-dp-action text-white shadow-dp-rest' : 'border border-dp-line bg-white text-dp-body hover:bg-dp-wash')
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-label={`${t('schedule.filtersLabel')}${extraFilterCount ? ` (${extraFilterCount})` : ''}`}
            onClick={() => setFiltersOpen((v) => !v)}
            className={
              'dp-press relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action ' +
              (filtersOpen || extraFilterCount ? 'border-dp-action bg-dp-tint text-dp-action-dark' : 'border-dp-line bg-white text-dp-primary hover:bg-dp-wash')
            }
          >
            <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden />
            {extraFilterCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-dp-action px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
                {extraFilterCount}
              </span>
            )}
          </button>
        </div>

        {filtersOpen && (
          <section aria-label={t('schedule.findAvailability')} className="mt-2 animate-dp-rise rounded-dp-md border border-dp-line bg-white p-3.5 shadow-dp-rest">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block min-w-0">
                <span className={FILTER_LABEL}>{t('schedule.filterChamber')}</span>
                <select
                  value={chamberFilter}
                  onChange={(e) => setChamberFilter(e.target.value)}
                  className="h-11 w-full min-w-0 rounded-dp-sm border border-dp-line bg-dp-wash px-2.5 text-[13px] font-medium text-dp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
                >
                  <option value="all">{t('schedule.allChambers')}</option>
                  {chamberOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.active ? '' : ' · ' + t('chambers.hiddenTag')}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block min-w-0">
                <span className={FILTER_LABEL}>{t('schedule.filterTime')}</span>
                <input
                  type="time"
                  value={timeFilter}
                  onChange={(e) => setTimeFilter(e.target.value)}
                  className="h-11 w-full min-w-0 rounded-dp-sm border border-dp-line bg-dp-wash px-2.5 text-[13px] font-medium text-dp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
                />
              </label>
            </div>
            {timeFilter && (
              <p className="mt-2.5 rounded-dp-sm bg-dp-tint px-3 py-2 text-[12px] leading-5 text-dp-ink">
                {activeAtTime ? t('schedule.activeAtTime', { time: timeFilter }) : t('schedule.upcomingAfterTime', { time: timeFilter })}
              </p>
            )}
          </section>
        )}

        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="dp-press mt-1.5 rounded-full px-2 py-1.5 text-[12px] font-semibold text-dp-primary transition hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
          >
            {t('schedule.clearFilters')}
          </button>
        )}
      </div>

      {/* Timeline */}
      {items.length === 0 ? (
        <div key={currentKey} className="mt-4 flex animate-dp-fade flex-col items-center rounded-dp-lg border border-dashed border-dp-line bg-white px-6 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-dp-tint text-dp-primary">
            <CalendarDays className="h-6 w-6" aria-hidden />
          </span>
          <p className="mt-3 text-[16px] font-semibold text-dp-ink">{t('schedule.empty.title')}</p>
          {canChangeDay ? (
            <>
              <p className="mt-1 max-w-[280px] text-[13px] leading-5 text-dp-muted">{t('schedule.empty.body')}</p>
              {dayEditChambers.length === 0 ? (
                <>
                  <p className="mt-4 max-w-[280px] text-[13px] leading-5 text-dp-body">{t('schedule.needChamber')}</p>
                  <button type="button" onClick={onAddChamber} className="dp-press mt-3 flex min-h-11 items-center rounded-dp-sm bg-dp-action px-4 text-[14px] font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action">{t('schedule.needChamberCta')}</button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setDaySheet({ kind: 'add', dateKey: currentKey, dateLabel: fmt.full.format(at(currentKey)) })}
                    className="dp-press mt-4 flex min-h-11 items-center gap-2 rounded-dp-sm bg-dp-action px-4 text-[14px] font-bold text-white shadow-dp-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
                  >
                    <Plus className="h-4 w-4" aria-hidden />
                    {t('schedule.empty.add')}
                  </button>
                  <button type="button" onClick={onOpenPlanner} className="dp-press mt-2 min-h-10 rounded-dp-sm px-3 text-[13px] font-semibold text-dp-primary hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action">
                    {t('schedule.empty.plan')}
                  </button>
                </>
              )}
            </>
          ) : null}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="mt-4 flex animate-dp-fade flex-col items-center rounded-dp-lg border border-dashed border-dp-line bg-white px-6 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-dp-tint text-dp-primary">
            <CalendarDays className="h-6 w-6" aria-hidden />
          </span>
          <p className="mt-3 text-[16px] font-semibold text-dp-ink">{t('schedule.filteredEmptyTitle')}</p>
          <p className="mt-1 max-w-[280px] text-[13px] leading-5 text-dp-muted">{t('schedule.filteredEmptyBody')}</p>
          <button
            type="button"
            onClick={clearFilters}
            className="dp-press mt-4 flex min-h-11 items-center rounded-dp-sm border border-dp-action bg-white px-4 text-[14px] font-semibold text-dp-action-dark transition-colors hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
          >
            {t('schedule.clearFilters')}
          </button>
        </div>
      ) : (
        <ol key={currentKey} className="relative mt-4 space-y-3 before:absolute before:bottom-6 before:left-[21px] before:top-6 before:w-0.5 before:rounded-full before:bg-dp-line">
          {visibleItems.map((item, i) => {
            const warn = warnings.find((w) => w.fromKey === item.key);
            const status = now ? statusOf(item, currentKey, now) : null;
            const live = status?.kind === 'active';
            const done = status?.kind === 'completed' || item.cancelled;
            const enter = dir === null ? 'animate-dp-rise' : dir === 'next' ? 'animate-dp-slide-next' : 'animate-dp-slide-prev';
            return (
              <li
                key={item.key}
                className={'relative flex gap-3 motion-reduce:animate-none ' + enter}
                style={{ animationDelay: `${Math.min(i, 6) * 45}ms` }}
              >
                <span aria-hidden className="relative z-10 ml-4 mt-[22px] h-3 w-3 shrink-0">
                  {live && <span className="absolute inset-0 animate-ping rounded-full opacity-60 motion-reduce:hidden" style={{ backgroundColor: chamberColors[item.chamberId] ?? '#0CAF74' }} />}
                  <span
                    className={'absolute inset-0 rounded-full ring-2 ring-white transition-opacity ' + (done ? 'opacity-40' : '')}
                    style={{ backgroundColor: chamberColors[item.chamberId] ?? '#0CAF74' }}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <SessionRow
                    item={item}
                    chamber={chambers[item.chamberId]}
                    status={status}
                    isToday={isToday}
                    dur={dur}
                    t={t}
                    onChange={canChangeDay && status?.kind !== 'completed' ? () => setDaySheet({
                      kind: 'item',
                      item,
                      dateKey: currentKey,
                      dateLabel: fmt.full.format(at(currentKey)),
                    }) : undefined}
                    changeLabel={t('schedule.day.editAria', {
                      date: fmt.full.format(at(currentKey)),
                      time: `${formatClock(formatMinutes(item.startMin))} – ${formatClock(formatMinutes(item.endMin))}`,
                    })}
                  />
                  {warn && (
                    <p className="mt-2 flex items-start gap-2 rounded-dp-sm bg-amber-50 px-3 py-2 text-[12px] leading-4 text-amber-900">
                      <TriangleAlert className="mt-px h-4 w-4 shrink-0" aria-hidden />
                      {t('schedule.travel', { minutes: warn.gapMin })}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      </div>

      {/* Add another session on this day (the empty day has its own primary action above) */}
      {canChangeDay && items.length > 0 && dayEditChambers.length > 0 && (
        <button
          type="button"
          onClick={() => setDaySheet({ kind: 'add', dateKey: currentKey, dateLabel: fmt.full.format(at(currentKey)) })}
          className="dp-press mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-dp-md border-[1.5px] border-dashed border-dp-action bg-dp-wash text-[15px] font-bold text-dp-action-dark transition-colors hover:bg-dp-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
        >
          <Plus className="h-5 w-5" aria-hidden />
          {t('schedule.day.addAnother')}
        </button>
      )}

      <DatePickerSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={goTo}
        value={currentKey}
        minKey={startKey}
        maxKey={lastKey}
        todayKey={liveToday}
        marks={pickerMarks}
        dateLocale={dateLocale}
      />

      <DayChangeSheet
        state={daySheet}
        chambers={dayEditChambers}
        onClose={() => setDaySheet(null)}
        onDone={() => {
          setDaySheet(null);
          router.refresh();
        }}
      />
    </section>
  );
}

type TFn = ReturnType<typeof useT>;

function SessionRow({
  item,
  chamber,
  status,
  isToday,
  dur,
  t,
  onChange,
  changeLabel,
}: {
  item: DayItem;
  chamber: ChamberInfo | undefined;
  status: SessionStatus | null;
  isToday: boolean;
  dur: (min: number) => string;
  t: TFn;
  onChange?: () => void;
  changeLabel: string;
}) {
  const kind = status?.kind ?? 'upcoming';
  const tone =
    kind === 'cancelled' ? 'border-rose-200 bg-rose-50/70'
    : kind === 'completed' ? 'border-dp-line bg-dp-wash opacity-75'
    : kind === 'active' ? 'border-life-600/40 bg-white shadow-dp-live'
    : 'border-dp-line bg-white shadow-dp-rest';

  const timeText = `${formatClock(formatMinutes(item.startMin))} – ${formatClock(formatMinutes(item.endMin))}`;
  const address = formatAddress(chamber?.address);

  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className={'whitespace-nowrap text-[18px] font-bold leading-6 tracking-[-0.01em] tabular-nums text-dp-ink ' + (kind === 'cancelled' ? 'text-rose-700 line-through decoration-rose-400/70' : '')}>
          {timeText}
        </span>
        {onChange && <ChevronRight className="h-5 w-5 shrink-0 text-dp-muted" aria-hidden />}
      </span>
      <span className="mt-1.5 flex items-start justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 text-[15px] font-semibold leading-6 text-dp-ink [overflow-wrap:anywhere]">{chamber?.name ?? '—'}</span>
          {chamber && !chamber.active && (
            <span className="inline-flex h-5 items-center rounded-full bg-neutral-100 px-2 text-[11px] font-semibold leading-none text-neutral-600">{t('chambers.hiddenTag')}</span>
          )}
        </span>
        <SourceOrStatusChip item={item} status={status} isToday={isToday} t={t} dur={dur} />
      </span>
      {address && (
        <span className="mt-1 flex items-start gap-1.5 text-[13px] leading-5 text-dp-muted">
          <MapPin className="mt-[3px] h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 line-clamp-2">{address}</span>
        </span>
      )}
      {item.source === 'changed' && item.usualStartMin != null && item.usualEndMin != null && (
        <span className="mt-1.5 block text-[12px] leading-4 text-dp-primary">
          {t('schedule.changed')} · {t('schedule.usually', { time: `${formatClock(formatMinutes(item.usualStartMin))} – ${formatClock(formatMinutes(item.usualEndMin))}` })}
        </span>
      )}
      {item.note && <span className="mt-1.5 block text-[12px] italic leading-4 text-dp-muted">“{item.note}”</span>}
      {status?.kind === 'active' && (
        <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-life-50" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(status.progress * 100)}>
          <span className="block h-full rounded-full bg-life-600 transition-[width] duration-700 ease-dp-out motion-reduce:transition-none" style={{ width: `${Math.round(status.progress * 100)}%` }} />
        </span>
      )}
    </>
  );

  if (onChange) {
    return (
      <button
        type="button"
        onClick={onChange}
        aria-label={changeLabel}
        className={'dp-press block w-full rounded-dp-md border p-4 text-left transition-[box-shadow,border-color] duration-200 hover:shadow-dp-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action ' + tone}
      >
        {body}
      </button>
    );
  }
  return <article className={'rounded-dp-md border p-4 ' + tone}>{body}</article>;
}

function SourceOrStatusChip({ item, status, isToday, t, dur }: { item: DayItem; status: SessionStatus | null; isToday: boolean; t: TFn; dur: (min: number) => string }) {
  const base = 'inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold leading-none';
  if (item.cancelled) {
    return <span className={base + ' bg-rose-100 text-rose-800'}>{t('schedule.status.cancelled')}</span>;
  }
  // "Extra" is a today-only idea; a session added for a later date looks like any other session.
  if (item.source === 'added' && isToday) {
    return <span className={base + ' bg-amber-100 text-amber-900'}>{t('schedule.extra')}</span>;
  }
  if (item.source === 'changed') {
    return <span className={base + ' bg-blue-50 text-blue-800'}>{t('schedule.changed')}</span>;
  }
  if (!status) return null;
  switch (status.kind) {
    case 'active':
      return (
        <span className={base + ' bg-life-50 text-life-700'}>
          <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-life-600 motion-reduce:animate-none" />
          {t('schedule.timeLeft', { time: dur(status.minutesLeft) })}
        </span>
      );
    case 'completed':
      return (
        <span className={base + ' bg-neutral-100 text-neutral-700'}>
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
          {t('schedule.status.completed')}
        </span>
      );
    case 'cancelled':
      return <span className={base + ' bg-rose-100 text-rose-800'}>{t('schedule.status.cancelled')}</span>;
    default:
      return (
        <span className={base + ' bg-dp-tint text-dp-action-dark'}>
          {status.minutesUntil != null && status.minutesUntil < 24 * 60
            ? t('schedule.startsIn', { time: dur(status.minutesUntil) })
            : t('schedule.status.upcoming')}
        </span>
      );
  }
}
