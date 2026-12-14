'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock3, MapPin, TriangleAlert } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { useResolvedLocale } from '@/lib/i18n-client';
import { OverviewHeader } from '@/components/doctor-portal/overview-ui';
import { DayChangeSheet, type DaySheetState } from '@/components/doctor-portal/DayChangeSheet';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { addDays, formatMinutes, istNow, parseHHMM, weekdayOf } from '@/lib/ist-time';
import {
  resolveDay,
  statusOf,
  travelWarnings,
  type DayItem,
  type ExceptionRow,
  type SessionRow,
  type SessionStatus,
} from '@/lib/doctor-schedule';

type Props = {
  todayKey: string;
  startKey: string;
  dayCount: number;
  sessions: SessionRow[];
  exceptions: ExceptionRow[];
  chambers: Record<string, { name: string; address: string; active: boolean }>;
};

const TICK_MS = 30_000;

/**
 * Phase 1 of the daily schedule: one full-width day at a time. Horizontal
 * scroll-snap gives the swipe (with snap-stop so a fast flick still lands on
 * a whole day); each day scrolls vertically on its own. Statuses are computed
 * in IST and refreshed every 30 seconds.
 */
export function DailySchedulePager({ todayKey, startKey, dayCount, sessions, exceptions, chambers }: Props) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [daySheet, setDaySheet] = useState<DaySheetState | null>(null);
  const [chamberFilter, setChamberFilter] = useState('all');
  const [timeFilter, setTimeFilter] = useState('');
  const locale = useResolvedLocale();
  const dateLocale = locale === 'bn' ? 'bn-IN' : locale === 'hi' ? 'hi-IN' : 'en-IN';

  const todayIndex = Math.max(0, Math.min(dayCount - 1, daysBetween(startKey, todayKey)));
  const [index, setIndex] = useState(todayIndex);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const raf = useRef<number | null>(null);

  const days = useMemo(() => {
    return Array.from({ length: dayCount }, (_, i) => {
      const key = addDays(startKey, i);
      const items = resolveDay(sessions, exceptions, key);
      return { key, items, warnings: travelWarnings(items) };
    });
  }, [dayCount, startKey, sessions, exceptions]);

  const liveToday = now ? istNow(now).dateKey : todayKey;

  const fmt = useMemo(
    () => ({
      full: new Intl.DateTimeFormat(dateLocale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }),
      short: new Intl.DateTimeFormat(dateLocale, { weekday: 'short', timeZone: 'UTC' }),
      num: new Intl.DateTimeFormat(dateLocale, { day: 'numeric', timeZone: 'UTC' }),
    }),
    [dateLocale]
  );
  const at = (key: string) => new Date(`${key}T00:00:00Z`);
  const chamberOptions = useMemo(
    () => Object.entries(chambers).map(([id, c]) => ({ id, name: c.name, active: c.active })),
    [chambers]
  );

  const dayEditChambers = useMemo(
    () => Object.entries(chambers).filter(([, c]) => c.active).map(([id, c]) => ({ id, name: c.name })),
    [chambers]
  );

  const goTo = useCallback((i: number, smooth = true) => {
    const el = scroller.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(dayCount - 1, i));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: clamped * el.clientWidth, behavior: smooth && !reduce ? 'smooth' : 'auto' });
  }, [dayCount]);

  // Open on today, before first paint of the pager.
  useEffect(() => {
    goTo(todayIndex, false);
    setNow(new Date());
    setReady(true);
  }, [goTo, todayIndex]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  // Keep the same day in view if the width changes (rotation, resize).
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => goTo(index, false));
    ro.observe(el);
    return () => ro.disconnect();
  }, [goTo, index]);

  const onScroll = () => {
    if (raf.current != null) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = null;
      const el = scroller.current;
      if (!el || el.clientWidth === 0) return;
      const next = Math.round(el.scrollLeft / el.clientWidth);
      setIndex((cur) => (cur === next ? cur : next));
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(index - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(index + 1); }
  };

  const current = days[index] ?? days[todayIndex]!;
  const isToday = current.key === liveToday;
  const weekStartIndex = index - (weekdayOf(current.key) - 1);
  const strip = Array.from({ length: 7 }, (_, i) => weekStartIndex + i).filter((i) => i >= 0 && i < dayCount);
  const liveCount = current.items.filter((i) => !i.cancelled).length;
  const selectedMinutes = timeFilter ? parseHHMM(timeFilter) : null;
  const itemsForDay = (items: DayItem[]) => {
    const chamberFiltered = items.filter((item) => chamberFilter === 'all' || item.chamberId === chamberFilter);
    if (selectedMinutes === null) return chamberFiltered;
    const active = chamberFiltered.find((item) => !item.cancelled && item.startMin <= selectedMinutes && selectedMinutes < item.endMin);
    return active ? [active] : chamberFiltered.filter((item) => !item.cancelled && item.startMin > selectedMinutes);
  };
  const activeAtTime = selectedMinutes === null ? null : itemsForDay(current.items).find((item) => !item.cancelled && item.startMin <= selectedMinutes && selectedMinutes < item.endMin) ?? null;

  const dur = (min: number) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    if (h > 0 && m > 0) return t('schedule.durHm', { h, m });
    if (h > 0) return t('schedule.durH', { h });
    return t('schedule.durM', { m });
  };

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-[480px] flex-col gap-4 overflow-x-clip px-4 pb-8 pt-1 sm:px-5">
      <OverviewHeader />

      <section className="space-y-1">
        <h1 className="text-[28px] font-semibold leading-8 tracking-[-0.035em] text-neutral-950">{t('schedule.title')}</h1>
        <p className="text-[14px] leading-5 text-neutral-600">{t('schedule.intro')}</p>
        <Link
          href="/doctor/schedule/manage"
          className="inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-dp-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary"
        >
          {t('schedule.manageSessions.link')} <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </section>

      <div className="flex items-center justify-between gap-2 rounded-[22px] border border-[#DFE8F5] bg-white p-2 shadow-[0_4px_14px_rgba(30,72,130,0.045)]">
        <button type="button" onClick={() => goTo(index - 1)} disabled={index === 0} aria-label={t('schedule.prevDay')} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#315E9E] transition hover:bg-[#EEF4FF] disabled:opacity-30">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="grid min-w-0 flex-1 grid-cols-7 gap-1" role="group" aria-label={t('schedule.pagerLabel')}>
          {strip.map((i) => {
            const d = days[i]!;
            const selected = i === index;
            const hasSessions = d.items.some((x) => !x.cancelled);
            return (
              <button key={d.key} type="button" onClick={() => goTo(i)} aria-current={selected ? 'date' : undefined}
                aria-label={t('schedule.dayLabel', { date: fmt.full.format(at(d.key)), count: d.items.filter((x) => !x.cancelled).length })}
                className={'flex min-h-[58px] min-w-0 flex-col items-center justify-center rounded-[14px] border text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1558C8] ' +
                  (selected ? 'border-[#1558C8] bg-[#1558C8] text-white shadow-[0_5px_12px_rgba(21,88,200,0.22)]'
                    : d.key === liveToday ? 'border-emerald-200 bg-[#F0FBF6] text-[#1A7251]'
                    : 'border-transparent bg-[#F6F8FC] text-[#536985] hover:border-[#D7E4F6] hover:bg-[#EFF5FF]')}>
                <span className={'text-[10px] font-semibold leading-3 ' + (selected ? 'text-white/85' : 'text-[#8190A6]')}>{fmt.short.format(at(d.key))}</span>
                <span className="mt-0.5 text-[16px] font-bold leading-5 tabular-nums">{fmt.num.format(at(d.key))}</span>
                <span aria-hidden className={'mt-1 h-1 w-1 rounded-full ' + (hasSessions ? (selected ? 'bg-white' : 'bg-[#3476CF]') : 'bg-transparent')} />
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => goTo(index + 1)} disabled={index === dayCount - 1} aria-label={t('schedule.nextDay')} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#315E9E] transition hover:bg-[#EEF4FF] disabled:opacity-30">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-3 px-1" aria-live="polite">
        <div className="min-w-0">
          <p className="truncate text-[19px] font-bold tracking-tight text-[#142B4B]">{isToday ? t('schedule.today') + ' · ' : ''}{fmt.full.format(at(current.key))}</p>
          <p className="mt-0.5 text-[12px] text-[#7889A2]">
            {liveCount === 0 ? t('schedule.sessionsNone') : liveCount === 1 ? t('schedule.sessionsOne') : t('schedule.sessionsMany', { count: liveCount })}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <label className="relative flex h-10 items-center gap-1.5 rounded-xl border border-[#D9E4F2] bg-white px-2.5 text-[#315E9E] shadow-sm">
            <CalendarDays className="h-4 w-4" />
            <span className="text-[11px] font-semibold">{t('schedule.chooseDate')}</span>
            <input type="date" aria-label={t('schedule.chooseDate')} value={current.key} min={startKey} max={addDays(startKey, dayCount - 1)}
              onChange={(e) => {
                if (!e.target.value) return;
                const next = daysBetween(startKey, e.target.value);
                setIndex(next);
                goTo(next, false);
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
          </label>
          {index !== todayIndex && (
            <button type="button" onClick={() => { setIndex(todayIndex); goTo(todayIndex, false); }} className="min-h-10 shrink-0 rounded-xl border border-[#D9E4F2] bg-[#F7FAFF] px-3 text-[11px] font-bold text-[#315E9E] transition hover:bg-[#EEF4FF]">
              {t('schedule.jumpToday')}
            </button>
          )}
        </div>
      </div>

      <section className="rounded-[22px] border border-[#DFE8F5] bg-white p-3.5 shadow-[0_4px_14px_rgba(30,72,130,0.045)]">
        <div className="mb-2 flex items-center gap-2 text-[12px] font-bold text-[#314B6D]">
          <Clock3 className="h-4 w-4 text-[#2868C2]" />
          {t('schedule.findAvailability')}
          {(chamberFilter !== 'all' || timeFilter) && (
            <button type="button" onClick={() => { setChamberFilter('all'); setTimeFilter(''); }} className="ml-auto text-[11px] font-semibold text-[#2868C2]">{t('schedule.clearFilters')}</button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block min-w-0">
            <span className="mb-1 block text-[10px] font-semibold text-[#8795A9]">{t('schedule.filterChamber')}</span>
            <select value={chamberFilter} onChange={(e) => setChamberFilter(e.target.value)} className="h-11 w-full min-w-0 rounded-xl border border-[#D9E4F2] bg-[#FBFCFE] px-2.5 text-[12px] font-medium text-[#304A6C]">
              <option value="all">{t('schedule.allChambers')}</option>
              {chamberOptions.map((chamber) => <option key={chamber.id} value={chamber.id}>{chamber.name}{chamber.active ? '' : ' · ' + t('chambers.hiddenTag')}</option>)}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-[10px] font-semibold text-[#8795A9]">{t('schedule.filterTime')}</span>
            <input type="time" value={timeFilter} onChange={(e) => setTimeFilter(e.target.value)} className="h-11 w-full min-w-0 rounded-xl border border-[#D9E4F2] bg-[#FBFCFE] px-2.5 text-[12px] font-medium text-[#304A6C]" />
          </label>
        </div>
        {timeFilter && (
          <p className="mt-2 rounded-xl bg-[#EFF5FF] px-3 py-2 text-[11px] leading-5 text-[#43658F]">
            {activeAtTime ? t('schedule.activeAtTime', { time: timeFilter }) : t('schedule.upcomingAfterTime', { time: timeFilter })}
          </p>
        )}
      </section>

      {current.key >= liveToday && (
        <section className="flex items-center justify-between gap-3 rounded-2xl border border-[#DCE7F5] bg-white px-3.5 py-3 shadow-[0_3px_12px_rgba(30,72,130,0.04)]">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#203D64]">{t('schedule.day.title')}</p>
            <p className="mt-0.5 text-[11px] leading-4 text-[#74869F]">{t('schedule.day.changeHelp', { date: fmt.full.format(at(current.key)) })}</p>
          </div>
          <button
            type="button"
            disabled={dayEditChambers.length === 0}
            onClick={() => setDaySheet({ kind: 'add', dateKey: current.key, dateLabel: fmt.full.format(at(current.key)) })}
            className="min-h-11 shrink-0 rounded-xl bg-[#1558C8] px-3.5 text-[12px] font-bold text-white shadow-sm transition hover:bg-[#104AA9] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t('schedule.day.addExtra')}
          </button>
        </section>
      )}
      <div
        ref={scroller}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label={t('schedule.pagerLabel')}
        className={
          '-mx-4 flex w-[calc(100%+2rem)] min-w-0 max-w-none snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] focus-visible:outline-none sm:-mx-5 sm:w-[calc(100%+2.5rem)] [&::-webkit-scrollbar]:hidden ' +
          (ready ? 'opacity-100' : 'opacity-0')
        }
        style={{ scrollBehavior: 'auto' }}
      >
        {days.map((day, i) => {
          const dayVisibleItems = itemsForDay(day.items);
          return (
          <section
            key={day.key}
            aria-hidden={i !== index}
            className="w-full shrink-0 snap-center px-4 [scroll-snap-stop:always] sm:px-5"
          >
            {dayVisibleItems.length === 0 ? (
              <EmptyDay title={timeFilter ? t('schedule.noSessionsAfterTime') : t('schedule.empty.title')} body={timeFilter ? t('schedule.noSessionsAfterTimeBody') : t('schedule.empty.body')} cta={t('schedule.manageSessions.emptyCta')} />
            ) : (
              <ol className="relative space-y-3 pl-4 before:absolute before:bottom-5 before:left-[7px] before:top-5 before:w-px before:bg-gradient-to-b before:from-[#9DBBE7] before:via-[#D8E4F5] before:to-transparent">
                {dayVisibleItems.map((item) => {
                  const warn = day.warnings.find((w) => w.fromKey === item.key);
                  return (
                    <li key={item.key} className="relative">
                      <span aria-hidden className="absolute -left-[19px] top-5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#4D83CB] shadow-[0_0_0_2px_#D9E7FA]" />
                      <SessionCard
                        item={item}
                        chamber={chambers[item.chamberId]}
                        status={now ? statusOf(item, day.key, now) : null}
                        dur={dur}
                        t={t}
                        onChange={day.key >= liveToday ? () => setDaySheet({
                          kind: 'item',
                          item,
                          dateKey: day.key,
                          dateLabel: fmt.full.format(at(day.key)),
                        }) : undefined}
                        changeLabel={t('schedule.day.editAria', {
                          date: fmt.full.format(at(day.key)),
                          time: `${formatClock(formatMinutes(item.startMin))} – ${formatClock(formatMinutes(item.endMin))}`,
                        })}
                      />
                      {warn && (
                        <p className="mt-2 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[12px] leading-4 text-amber-900">
                          <TriangleAlert className="mt-px h-4 w-4 shrink-0" aria-hidden />
                          {t('schedule.travel', { minutes: warn.gapMin })}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
          );
        })}
      </div>

      <DayChangeSheet
        state={daySheet}
        chambers={dayEditChambers}
        onClose={() => setDaySheet(null)}
        onDone={() => {
          setDaySheet(null);
          router.refresh();
        }}
      />
    </main>
  );
}

function daysBetween(a: string, b: string): number {
  return Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86_400_000);
}

function EmptyDay({ title, body, cta }: { title: string; body: string; cta: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-dp-line bg-dp-wash px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-dp-tint text-dp-primary">
        <CalendarDays className="h-6 w-6" aria-hidden />
      </span>
      <p className="mt-3 text-[16px] font-semibold text-dp-ink">{title}</p>
      <p className="mt-1 max-w-[280px] text-[13px] leading-5 text-dp-body">{body}</p>
      <Link
        href="/doctor/schedule/manage"
        className="mt-4 flex min-h-11 items-center rounded-xl border border-dp-action bg-white px-4 text-[14px] font-semibold text-dp-action-dark transition-colors hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary"
      >
        {cta}
      </Link>
    </div>
  );
}

type TFn = ReturnType<typeof useT>;

function SessionCard({
  item,
  chamber,
  status,
  dur,
  t,
  onChange,
  changeLabel,
}: {
  item: DayItem;
  chamber: { name: string; address: string; active: boolean } | undefined;
  status: SessionStatus | null;
  dur: (min: number) => string;
  t: TFn;
  onChange?: () => void;
  changeLabel: string;
}) {
  const kind = status?.kind ?? 'upcoming';
  const tone =
    kind === 'active' ? 'border-emerald-300 bg-white shadow-[0_2px_14px_rgba(16,185,129,0.14)]'
    : kind === 'completed' ? 'border-neutral-200 bg-neutral-50 opacity-70 grayscale'
    : kind === 'cancelled' ? 'border-rose-200 bg-rose-50/50'
    : 'border-dp-line bg-white shadow-[0_2px_10px_rgba(29,78,216,0.05)]';
  const rail =
    kind === 'active' ? 'bg-emerald-500'
    : kind === 'completed' ? 'bg-neutral-300'
    : kind === 'cancelled' ? 'bg-rose-400'
    : 'bg-dp-action';

  const timeText = `${formatClock(formatMinutes(item.startMin))} – ${formatClock(formatMinutes(item.endMin))}`;

  return (
    <article className={'relative overflow-hidden rounded-2xl border p-4 pl-5 ' + tone}>
      <span aria-hidden className={'absolute inset-y-0 left-0 w-1.5 ' + rail} />
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
        <p className={'whitespace-nowrap text-[19px] font-semibold leading-6 tracking-tight tabular-nums text-dp-ink ' + (kind === 'cancelled' ? 'line-through decoration-rose-400/70' : '')}>
          {timeText}
        </p>
        {status && <StatusChip status={status} t={t} dur={dur} />}
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-2">
        <h3 className="text-[15px] font-semibold text-dp-ink">{chamber?.name ?? '—'}</h3>
        {chamber && !chamber.active && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-600">{t('chambers.hiddenTag')}</span>}
      </div>
      {chamber?.address && (
        <p className="mt-0.5 flex items-start gap-1.5 text-[13px] leading-5 text-dp-body">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-dp-muted" aria-hidden />
          <span className="line-clamp-2">{chamber.address}</span>
        </p>
      )}

      {status?.kind === 'active' && (
        <div className="mt-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-emerald-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(status.progress * 100)}>
            <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${Math.round(status.progress * 100)}%` }} />
          </div>
        </div>
      )}

      {onChange && (
        <button
          type="button"
          onClick={onChange}
          aria-label={changeLabel}
          className="mt-3 flex min-h-11 items-center rounded-xl border border-dp-line bg-white px-3.5 text-[13px] font-semibold text-dp-action-dark transition-colors hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary"
        >
          {t('schedule.day.edit')}
        </button>
      )}

      {(item.source !== 'weekly' || item.note) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-dp-muted">
          {item.source === 'changed' && item.usualStartMin != null && item.usualEndMin != null && (
            <span>
              {t('schedule.changed')} · {t('schedule.usually', { time: `${formatClock(formatMinutes(item.usualStartMin))} – ${formatClock(formatMinutes(item.usualEndMin))}` })}
            </span>
          )}
          {item.source === 'added' && <span>{t('schedule.extra')}</span>}
          {item.note && <span className="text-dp-body">“{item.note}”</span>}
        </div>
      )}
    </article>
  );
}

function StatusChip({ status, t, dur }: { status: SessionStatus; t: TFn; dur: (min: number) => string }) {
  const base = 'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold';
  switch (status.kind) {
    case 'active':
      return (
        <span className={base + ' bg-emerald-50 text-emerald-800'}>
          <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-emerald-500 motion-reduce:animate-none" />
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
        <span className={base + ' bg-blue-50 text-blue-800'}>
          {status.minutesUntil != null && status.minutesUntil < 24 * 60
            ? t('schedule.startsIn', { time: dur(status.minutesUntil) })
            : t('schedule.status.upcoming')}
        </span>
      );
  }
}
