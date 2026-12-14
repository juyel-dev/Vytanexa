'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, MapPin, Plus, TriangleAlert } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { useResolvedLocale } from '@/lib/i18n-client';
import { DayChangeSheet, type DaySheetState } from '@/components/doctor-portal/DayChangeSheet';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { addDays, formatMinutes, istNow } from '@/lib/ist-time';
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
  const locale = useResolvedLocale();
  const dateLocale = locale === 'bn' ? 'bn-IN' : locale === 'hi' ? 'hi-IN' : 'en-IN';

  const todayIndex = Math.max(0, Math.min(dayCount - 1, daysBetween(startKey, todayKey)));
  const [index, setIndex] = useState(todayIndex);
  const clampedIndex = Math.max(0, Math.min(dayCount - 1, index));

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const liveToday = now ? istNow(now).dateKey : todayKey;
  const currentKey = addDays(startKey, clampedIndex);
  const isToday = currentKey === liveToday;

  const items = useMemo(() => resolveDay(sessions, exceptions, currentKey), [sessions, exceptions, currentKey]);
  const warnings = useMemo(() => travelWarnings(items), [items]);
  const liveCount = items.filter((i) => !i.cancelled).length;

  const dayEditChambers = useMemo(
    () => Object.entries(chambers).filter(([, c]) => c.active).map(([id, c]) => ({ id, name: c.name })),
    [chambers],
  );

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

  return (
    <section aria-label={t('schedule.pagerLabel')}>
      {/* Day navigation: < today > */}
      <div className="mt-2 flex items-start gap-2">
        <button
          type="button"
          onClick={() => setIndex(clampedIndex - 1)}
          disabled={clampedIndex === 0}
          aria-label={t('schedule.prevDay')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#DCE7E1] bg-white text-[#0A6E46] transition hover:bg-[#E6F2EC] disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6E46]"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1 pt-0.5 text-center" aria-live="polite">
          <p className="truncate text-[20px] font-bold leading-6 tracking-tight text-[#14261C]">{relLabel}</p>
          <p className="mt-0.5 text-[13px] leading-5 text-[#64736B]">{dateLine}</p>
          <div className="mt-1 flex items-center justify-center gap-2">
            {clampedIndex !== todayIndex && (
              <button
                type="button"
                onClick={() => setIndex(todayIndex)}
                className="min-h-9 rounded-full px-2 text-[12px] font-bold text-[#0A6E46] transition hover:bg-[#E6F2EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6E46]"
              >
                {t('schedule.jumpToday')}
              </button>
            )}
            <label className="relative flex min-h-9 cursor-pointer items-center gap-1 rounded-full px-2 text-[12px] font-bold text-[#0A6E46] transition hover:bg-[#E6F2EC] focus-within:ring-2 focus-within:ring-[#0A6E46]">
              <CalendarDays className="h-4 w-4" aria-hidden />
              <span>{t('schedule.chooseDate')}</span>
              <input
                type="date"
                aria-label={t('schedule.chooseDate')}
                value={currentKey}
                min={startKey}
                max={addDays(startKey, dayCount - 1)}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setIndex(daysBetween(startKey, e.target.value));
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
          </div>
          <p className="text-[12px] text-[#82938A]">
            {liveCount === 0 ? t('schedule.sessionsNone') : liveCount === 1 ? t('schedule.sessionsOne') : t('schedule.sessionsMany', { count: liveCount })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIndex(clampedIndex + 1)}
          disabled={clampedIndex === dayCount - 1}
          aria-label={t('schedule.nextDay')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#DCE7E1] bg-white text-[#0A6E46] transition hover:bg-[#E6F2EC] disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6E46]"
        >
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>

      {/* Timeline */}
      {items.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-[20px] border border-dashed border-[#CFE0D6] bg-white px-6 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E6F2EC] text-[#0A6E46]">
            <CalendarDays className="h-6 w-6" aria-hidden />
          </span>
          <p className="mt-3 text-[16px] font-semibold text-[#14261C]">{t('schedule.empty.title')}</p>
          <p className="mt-1 max-w-[280px] text-[13px] leading-5 text-[#64736B]">{t('schedule.empty.body')}</p>
          <Link
            href="/doctor/schedule/manage"
            className="mt-4 flex min-h-11 items-center rounded-xl border border-[#0A6E46] bg-white px-4 text-[14px] font-semibold text-[#064E31] transition-colors hover:bg-[#E6F2EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6E46]"
          >
            {t('schedule.manageSessions.emptyCta')}
          </Link>
        </div>
      ) : (
        <ol className="relative mt-4 space-y-3 before:absolute before:bottom-5 before:left-[21px] before:top-5 before:w-px before:bg-[#D8E4DC]">
          {items.map((item) => {
            const warn = warnings.find((w) => w.fromKey === item.key);
            const status = now ? statusOf(item, currentKey, now) : null;
            return (
              <li key={item.key} className="relative flex gap-3">
                <span
                  aria-hidden
                  className="z-10 ml-[15px] mt-5 h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white"
                  style={{ backgroundColor: chamberColors[item.chamberId] ?? '#94A89E' }}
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

      {/* Add an extra session on this day */}
      {canChangeDay && (
        <button
          type="button"
          disabled={dayEditChambers.length === 0}
          onClick={() => setDaySheet({ kind: 'add', dateKey: currentKey, dateLabel: fmt.full.format(at(currentKey)) })}
          className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-[#0A6E46] bg-[#E6F2EC] text-[15px] font-bold text-[#064E31] transition hover:bg-[#DCEFE4] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6E46]"
        >
          <Plus className="h-5 w-5" aria-hidden />
          {t('schedule.day.addExtra')}
        </button>
      )}

      {/* Weekly recurring sessions */}
      <Link
        href="/doctor/schedule/manage"
        className="mt-3 flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-[#DCE7E1] bg-white px-4 text-[14px] font-semibold text-[#31503F] transition-colors hover:bg-[#F2F7F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6E46]"
      >
        {t('schedule.manageSessions.link')}
        <ChevronRight className="h-4 w-4 shrink-0 text-[#0A6E46]" aria-hidden />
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

function daysBetween(a: string, b: string): number {
  return Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86_400_000);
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
    : kind === 'completed' ? 'border-[#E1E8E3] bg-[#F7FAF8] opacity-70'
    : kind === 'active' ? 'border-[#9FD8BC] bg-white shadow-[0_2px_14px_rgba(10,110,70,0.12)]'
    : 'border-[#DCE7E1] bg-white shadow-[0_2px_10px_rgba(10,80,55,0.05)]';

  const timeText = `${formatClock(formatMinutes(item.startMin))} – ${formatClock(formatMinutes(item.endMin))}`;

  const body = (
    <>
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-[15px] font-bold leading-5 text-[#14261C]">{chamber?.name ?? '—'}</span>
        {chamber && !chamber.active && (
          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-600">{t('chambers.hiddenTag')}</span>
        )}
        <span className="ml-auto flex items-center gap-1.5">
          <SourceOrStatusChip item={item} status={status} t={t} dur={dur} />
          {onChange && <ChevronRight className="h-5 w-5 shrink-0 text-[#82938A]" aria-hidden />}
        </span>
      </span>
      <span className={'mt-1 block text-[17px] font-bold leading-6 tracking-tight tabular-nums text-[#14261C] ' + (kind === 'cancelled' ? 'text-rose-700 line-through decoration-rose-400/70' : '')}>
        {timeText}
      </span>
      {chamber?.address && (
        <span className="mt-0.5 flex items-start gap-1.5 text-[13px] leading-5 text-[#64736B]">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#82938A]" aria-hidden />
          <span className="line-clamp-2">{chamber.address}</span>
        </span>
      )}
      {item.source === 'changed' && item.usualStartMin != null && item.usualEndMin != null && (
        <span className="mt-1 block text-[12px] leading-4 text-[#315E9E]">
          {t('schedule.changed')} · {t('schedule.usually', { time: `${formatClock(formatMinutes(item.usualStartMin))} – ${formatClock(formatMinutes(item.usualEndMin))}` })}
        </span>
      )}
      {item.note && <span className="mt-1 block text-[12px] italic leading-4 text-[#64736B]">“{item.note}”</span>}
      {status?.kind === 'active' && (
        <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-[#E0F2E8]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(status.progress * 100)}>
          <span className="block h-full rounded-full bg-[#0A6E46] transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${Math.round(status.progress * 100)}%` }} />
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
        className={'block w-full rounded-[18px] border p-4 text-left transition hover:border-[#9FD8BC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6E46] ' + tone}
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
        <span className={base + ' bg-[#E6F2EC] text-[#064E31]'}>
          <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-[#0A6E46] motion-reduce:animate-none" />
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
