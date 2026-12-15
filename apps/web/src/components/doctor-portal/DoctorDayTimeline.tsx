'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, MapPin, Plus, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { useResolvedLocale } from '@/lib/i18n-client';
import { DayChangeSheet, type DaySheetState } from '@/components/doctor-portal/DayChangeSheet';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { dayEditChamberOptions } from '@/lib/day-change-chambers';
import { addDays, formatMinutes, istNow, parseHHMM } from '@/lib/ist-time';
import {
  NO_FILTERS,
  filterDayItems,
  hasActiveFilters,
  resolveSelectedKey,
  selectionFor,
  type StatusFilter,
} from '@/lib/schedule-view';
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
};

const TICK_MS = 30_000;
const FILTER_LABEL = 'mb-1 block text-[10px] font-semibold text-dp-muted';

/**
 * One day of sessions, chamber-first timeline: chamber name + time per row,
 * IST status and one-day-change badges inline. Tapping a row (today or later)
 * opens the same DayChangeSheet the old pager used, so cancel / change /
 * restore / add-extra behave exactly as before. Weekly recurring sessions
 * stay in SessionManager (/doctor/schedule/manage).
 */
export function DoctorDayTimeline({ todayKey, startKey, dayCount, sessions, exceptions, chambers, chamberColors }: Props) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [daySheet, setDaySheet] = useState<DaySheetState | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [chamberFilter, setChamberFilter] = useState('all');
  const [timeFilter, setTimeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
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
  const goTo = (key: string) => setSelected(selectionFor(key, liveToday, startKey, dayCount));
  const goBy = (delta: number) => goTo(addDays(currentKey, delta));
  const showJumpToday = currentKey !== liveToday && liveToday >= startKey && liveToday <= lastKey;

  const items = useMemo(() => resolveDay(sessions, exceptions, currentKey), [sessions, exceptions, currentKey]);
  const warnings = useMemo(() => travelWarnings(items), [items]);
  const liveCount = items.filter((i) => !i.cancelled).length;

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
    );
    return { activeAtTime: r.activeAtTime, visibleItems: r.visible };
  })();
  const hasFilters = hasActiveFilters(filters) || timeFilter !== '';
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
        className={'overflow-x-clip rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action ' + (dragging ? '' : 'transition-transform duration-200 ease-out motion-reduce:transition-none')}
      >
      {/* Day navigation: < today > */}
      <div className="mt-2 flex items-start gap-2">
        <button
          type="button"
          onClick={() => goBy(-1)}
          disabled={currentKey <= startKey}
          aria-label={t('schedule.prevDay')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-dp-line bg-white text-dp-primary transition hover:bg-dp-wash disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1 pt-0.5 text-center" aria-live="polite">
          <p className="truncate text-[20px] font-bold leading-6 tracking-tight text-dp-ink">{relLabel}</p>
          <p className="mt-0.5 text-[13px] leading-5 text-dp-muted">{dateLine}</p>
          <div className="mt-1 flex items-center justify-center gap-2">
            {showJumpToday && (
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="min-h-9 rounded-full px-2 text-[12px] font-bold text-dp-primary transition hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
              >
                {t('schedule.jumpToday')}
              </button>
            )}
            <label className="relative flex min-h-9 cursor-pointer items-center gap-1 rounded-full px-2 text-[12px] font-bold text-dp-primary transition hover:bg-dp-wash focus-within:ring-2 focus-within:ring-dp-action">
              <CalendarDays className="h-4 w-4" aria-hidden />
              <span>{t('schedule.chooseDate')}</span>
              <input
                type="date"
                aria-label={t('schedule.chooseDate')}
                value={currentKey}
                min={startKey}
                max={lastKey}
                onChange={(e) => {
                  if (!e.target.value) return;
                  goTo(e.target.value);
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
          </div>
          <p className="text-[12px] text-dp-muted">
            {liveCount === 0 ? t('schedule.sessionsNone') : liveCount === 1 ? t('schedule.sessionsOne') : t('schedule.sessionsMany', { count: liveCount })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => goBy(1)}
          disabled={currentKey >= lastKey}
          aria-label={t('schedule.nextDay')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-dp-line bg-white text-dp-primary transition hover:bg-dp-wash disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
        >
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>

      {/* Filters: chamber, time-of-day availability, status / type */}
      <section className="mt-4 rounded-[20px] border border-dp-line bg-white p-3.5 shadow-[0_2px_10px_rgba(10,80,55,0.05)]">
        <div className="mb-2 flex items-center gap-2 text-[12px] font-bold text-dp-ink">
          <SlidersHorizontal className="h-4 w-4 text-dp-primary" aria-hidden />
          {t('schedule.findAvailability')}
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto rounded-full px-2 py-1 text-[11px] font-semibold text-dp-primary transition hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
            >
              {t('schedule.clearFilters')}
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block min-w-0">
            <span className={FILTER_LABEL}>{t('schedule.filterChamber')}</span>
            <select
              value={chamberFilter}
              onChange={(e) => setChamberFilter(e.target.value)}
              className="h-11 w-full min-w-0 rounded-xl border border-dp-line bg-dp-wash px-2.5 text-[12px] font-medium text-[#263D5D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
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
              className="h-11 w-full min-w-0 rounded-xl border border-dp-line bg-dp-wash px-2.5 text-[12px] font-medium text-[#263D5D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={t('schedule.findAvailability')}>
          {statusChips.map(([value, label]) => {
            const active = statusFilter === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(value)}
                className={
                  'min-h-9 rounded-full px-3 text-[12px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action ' +
                  (active ? 'bg-dp-action text-white shadow-sm' : 'border border-dp-line bg-dp-wash text-dp-body hover:bg-dp-tint')
                }
              >
                {label}
              </button>
            );
          })}
        </div>
        {timeFilter && (
          <p className="mt-2 rounded-xl bg-dp-tint px-3 py-2 text-[11px] leading-5 text-dp-ink">
            {activeAtTime ? t('schedule.activeAtTime', { time: timeFilter }) : t('schedule.upcomingAfterTime', { time: timeFilter })}
          </p>
        )}
      </section>

      {/* Timeline */}
      {items.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-[20px] border border-dashed border-dp-line bg-white px-6 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-dp-tint text-dp-primary">
            <CalendarDays className="h-6 w-6" aria-hidden />
          </span>
          <p className="mt-3 text-[16px] font-semibold text-dp-ink">{t('schedule.empty.title')}</p>
          <p className="mt-1 max-w-[280px] text-[13px] leading-5 text-dp-muted">{t('schedule.empty.body')}</p>
          <Link
            href="/doctor/schedule/manage"
            className="mt-4 flex min-h-11 items-center rounded-xl border border-dp-action bg-white px-4 text-[14px] font-semibold text-dp-action-dark transition-colors hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
          >
            {t('schedule.manageSessions.emptyCta')}
          </Link>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-[20px] border border-dashed border-dp-line bg-white px-6 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-dp-tint text-dp-primary">
            <CalendarDays className="h-6 w-6" aria-hidden />
          </span>
          <p className="mt-3 text-[16px] font-semibold text-dp-ink">{t('schedule.filteredEmptyTitle')}</p>
          <p className="mt-1 max-w-[280px] text-[13px] leading-5 text-dp-muted">{t('schedule.filteredEmptyBody')}</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 flex min-h-11 items-center rounded-xl border border-dp-action bg-white px-4 text-[14px] font-semibold text-dp-action-dark transition-colors hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
          >
            {t('schedule.clearFilters')}
          </button>
        </div>
      ) : (
        <ol className="relative mt-4 space-y-3 before:absolute before:bottom-5 before:left-[21px] before:top-5 before:w-px before:bg-[#D8E4DC]">
          {visibleItems.map((item) => {
            const warn = warnings.find((w) => w.fromKey === item.key);
            const status = now ? statusOf(item, currentKey, now) : null;
            return (
              <li key={item.key} className="relative flex gap-3">
                <span
                  aria-hidden
                  className="z-10 ml-[15px] mt-5 h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white"
                  style={{ backgroundColor: chamberColors[item.chamberId] ?? '#0CAF74' }}
                />
                <div className="min-w-0 flex-1">
                  <SessionRow
                    item={item}
                    chamber={chambers[item.chamberId]}
                    status={status}
                    dur={dur}
                    t={t}
                    onChange={canChangeDay ? () => setDaySheet({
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
                    <p className="mt-2 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[12px] leading-4 text-amber-900">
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

      {/* Add an extra session on this day */}
      {canChangeDay && (
        <button
          type="button"
          disabled={dayEditChambers.length === 0}
          onClick={() => setDaySheet({ kind: 'add', dateKey: currentKey, dateLabel: fmt.full.format(at(currentKey)) })}
          className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-dp-action bg-dp-wash text-[15px] font-bold text-dp-action-dark transition hover:bg-dp-tint disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
        >
          <Plus className="h-5 w-5" aria-hidden />
          {t('schedule.day.addExtra')}
        </button>
      )}

      {/* Weekly recurring sessions */}
      <Link
        href="/doctor/schedule/manage"
        className="mt-3 flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-dp-line bg-white px-4 text-[14px] font-semibold text-dp-ink transition-colors hover:bg-[#F2F7F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
      >
        {t('schedule.manageSessions.link')}
        <ChevronRight className="h-4 w-4 shrink-0 text-dp-primary" aria-hidden />
      </Link>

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
  dur,
  t,
  onChange,
  changeLabel,
}: {
  item: DayItem;
  chamber: ChamberInfo | undefined;
  status: SessionStatus | null;
  dur: (min: number) => string;
  t: TFn;
  onChange?: () => void;
  changeLabel: string;
}) {
  const kind = status?.kind ?? 'upcoming';
  const tone =
    kind === 'cancelled' ? 'border-rose-200 bg-rose-50/60'
    : kind === 'completed' ? 'border-[#E1E8E3] bg-dp-wash opacity-70'
    : kind === 'active' ? 'border-life-600 bg-white shadow-[0_2px_14px_rgba(12,175,116,0.14)]'
    : 'border-dp-line bg-white shadow-[0_2px_10px_rgba(10,80,55,0.05)]';

  const timeText = `${formatClock(formatMinutes(item.startMin))} – ${formatClock(formatMinutes(item.endMin))}`;

  const body = (
    <>
      <span className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 text-[15px] font-bold leading-5 text-dp-ink [overflow-wrap:anywhere]">{chamber?.name ?? '—'}</span>
        {chamber && !chamber.active && (
          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-600">{t('chambers.hiddenTag')}</span>
        )}
        <span className="ml-auto flex items-center gap-1.5">
          <SourceOrStatusChip item={item} status={status} t={t} dur={dur} />
          {onChange && <ChevronRight className="h-5 w-5 shrink-0 text-dp-muted" aria-hidden />}
        </span>
      </span>
      <span className={'mt-1 block text-[17px] font-bold leading-6 tracking-tight tabular-nums text-dp-ink ' + (kind === 'cancelled' ? 'text-rose-700 line-through decoration-rose-400/70' : '')}>
        {timeText}
      </span>
      {chamber?.address && (
        <span className="mt-0.5 flex items-start gap-1.5 text-[13px] leading-5 text-dp-muted">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-dp-muted" aria-hidden />
          <span className="min-w-0 line-clamp-2">{chamber.address}</span>
        </span>
      )}
      {item.source === 'changed' && item.usualStartMin != null && item.usualEndMin != null && (
        <span className="mt-1 block text-[12px] leading-4 text-[#315E9E]">
          {t('schedule.changed')} · {t('schedule.usually', { time: `${formatClock(formatMinutes(item.usualStartMin))} – ${formatClock(formatMinutes(item.usualEndMin))}` })}
        </span>
      )}
      {item.note && <span className="mt-1 block text-[12px] italic leading-4 text-dp-muted">“{item.note}”</span>}
      {status?.kind === 'active' && (
        <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-life-50" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(status.progress * 100)}>
          <span className="block h-full rounded-full bg-life-600 transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${Math.round(status.progress * 100)}%` }} />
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
        className={'block w-full rounded-[18px] border p-4 text-left transition hover:border-[#9FD8BC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action ' + tone}
      >
        {body}
      </button>
    );
  }
  return <article className={'rounded-[18px] border p-4 ' + tone}>{body}</article>;
}

function SourceOrStatusChip({ item, status, t, dur }: { item: DayItem; status: SessionStatus | null; t: TFn; dur: (min: number) => string }) {
  const base = 'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold';
  if (item.cancelled) {
    return <span className={base + ' bg-rose-100 text-rose-800'}>{t('schedule.status.cancelled')}</span>;
  }
  if (item.source === 'added') {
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
        <span className={base + ' bg-[#EEF4FF] text-[#1E4E8C]'}>
          {status.minutesUntil != null && status.minutesUntil < 24 * 60
            ? t('schedule.startsIn', { time: dur(status.minutesUntil) })
            : t('schedule.status.upcoming')}
        </span>
      );
  }
}
