'use client';

import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { addDays } from '@/lib/ist-time';
import { addMonths, monthGrid, monthKeyOf, type DayMark } from '@/lib/planner';

type Props = {
  /** 'YYYY-MM' shown. */
  month: string;
  onMonthChange: (month: string) => void;
  /** Inclusive selectable range; days outside it are shown but disabled. */
  minKey: string;
  maxKey: string;
  todayKey: string;
  selected: string[];
  onToggle: (key: string) => void;
  /** Multi-select only: tap a weekday name to toggle every selectable date of that weekday in this month. */
  onToggleWeekday?: (weekday: number, keys: string[]) => void;
  marks?: Record<string, DayMark>;
  dateLocale: string;
};

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action';

/**
 * Month calendar used by the Planner (multi-select) and the Choose-date sheet
 * (single select). Monday-first, IST dates as plain keys, touch targets 44px.
 */
export function PlannerCalendar({ month, onMonthChange, minKey, maxKey, todayKey, selected, onToggle, onToggleWeekday, marks, dateLocale }: Props) {
  const t = useT('doctorPortal');
  const weeks = useMemo(() => monthGrid(month), [month]);
  const chosen = useMemo(() => new Set(selected), [selected]);

  const monthLabel = new Intl.DateTimeFormat(dateLocale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));
  const weekdayShort = new Intl.DateTimeFormat(dateLocale, { weekday: 'short', timeZone: 'UTC' });
  const weekdayNames = Array.from({ length: 7 }, (_, i) => weekdayShort.format(new Date(`${addDays('2026-12-14', i)}T00:00:00Z`))); // 2026-12-14 is a Monday
  const fullDate = new Intl.DateTimeFormat(dateLocale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

  const canPrev = addMonths(month, -1) >= monthKeyOf(minKey);
  const canNext = addMonths(month, 1) <= monthKeyOf(maxKey);
  const selectable = (key: string) => key >= minKey && key <= maxKey;

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => onMonthChange(addMonths(month, -1))} disabled={!canPrev} aria-label={t('planner.prevMonth')} className={'dp-press flex h-10 w-10 items-center justify-center rounded-full text-dp-primary transition hover:bg-dp-wash disabled:opacity-30 ' + FOCUS}>
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <p className="text-[16px] font-bold tracking-[-0.01em] text-dp-ink" aria-live="polite">{monthLabel}</p>
        <button type="button" onClick={() => onMonthChange(addMonths(month, 1))} disabled={!canNext} aria-label={t('planner.nextMonth')} className={'dp-press flex h-10 w-10 items-center justify-center rounded-full text-dp-primary transition hover:bg-dp-wash disabled:opacity-30 ' + FOCUS}>
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>

      <div className="mt-1 grid grid-cols-7 text-center">
        {weekdayNames.map((name, i) => {
          const keys = weeks.flat().filter((d) => d.inMonth && selectable(d.key) && new Date(`${d.key}T00:00:00Z`).getUTCDay() === (i + 1) % 7).map((d) => d.key);
          return onToggleWeekday ? (
            <button key={i} type="button" disabled={keys.length === 0} onClick={() => onToggleWeekday(i + 1, keys)} className={'dp-press min-h-9 rounded-dp-sm text-[11px] font-bold uppercase tracking-wide text-dp-muted transition hover:bg-dp-wash hover:text-dp-action-dark disabled:opacity-30 ' + FOCUS}>
              {name}
            </button>
          ) : (
            <span key={i} className="flex min-h-9 items-center justify-center text-[11px] font-bold uppercase tracking-wide text-dp-muted">{name}</span>
          );
        })}
      </div>

      <div role="grid" aria-label={monthLabel} className="grid grid-cols-7 gap-y-0.5">
        {weeks.flat().map((d) => {
          const isSel = chosen.has(d.key);
          const ok = selectable(d.key);
          const mark = marks?.[d.key];
          const isToday = d.key === todayKey;
          const dateText = fullDate.format(new Date(`${d.key}T00:00:00Z`));
          const label = mark?.live ? t('schedule.dayLabel', { date: dateText, count: mark.live }) : dateText;
          return (
            <button
              key={d.key}
              type="button"
              role="gridcell"
              disabled={!ok}
              aria-pressed={isSel}
              aria-label={label}
              aria-current={isToday ? 'date' : undefined}
              onClick={() => onToggle(d.key)}
              className={
                'dp-press relative mx-auto flex h-11 w-11 flex-col items-center justify-center rounded-full text-[14px] font-semibold tabular-nums transition-colors duration-150 ' + FOCUS + ' ' +
                (isSel ? 'bg-dp-action text-white shadow-dp-rest'
                  : !ok ? 'text-dp-muted/40'
                  : d.inMonth ? 'text-dp-ink hover:bg-dp-tint' : 'text-dp-muted hover:bg-dp-wash') +
                (isToday && !isSel ? ' ring-2 ring-dp-action/60' : '')
              }
            >
              <span>{d.day}</span>
              {ok && mark && (mark.live > 0 || mark.changed) && (
                <span aria-hidden className="absolute bottom-1 flex gap-0.5">
                  {mark.live > 0 && <span className={'h-1 w-1 rounded-full ' + (isSel ? 'bg-white' : 'bg-life-600')} />}
                  {mark.changed && <span className={'h-1 w-1 rounded-full ' + (isSel ? 'bg-white/70' : 'bg-amber-500')} />}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
