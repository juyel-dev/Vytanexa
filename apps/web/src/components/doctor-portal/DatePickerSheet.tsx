'use client';

import { useEffect, useState } from 'react';
import { useT } from '@vytanexa/i18n/client';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { PlannerCalendar } from '@/components/doctor-portal/PlannerCalendar';
import { monthKeyOf, type DayMark } from '@/lib/planner';

/** In-app "Choose date" calendar. Replaces the invisible native date input, which many phones never opened. */
export function DatePickerSheet({
  open, onClose, onPick, value, monthHint, minKey, maxKey, todayKey, marks, dateLocale,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (key: string) => void;
  /** The chosen date, or '' when nothing is chosen yet (nothing is highlighted). */
  value: string;
  /** Month to open on when `value` is empty. */
  monthHint?: string;
  minKey: string;
  maxKey: string;
  todayKey: string;
  marks?: Record<string, DayMark>;
  dateLocale: string;
}) {
  const t = useT('doctorPortal');
  const [month, setMonth] = useState(monthKeyOf(value || monthHint || todayKey));
  useEffect(() => { if (open) setMonth(monthKeyOf(value || monthHint || todayKey)); }, [open, value, monthHint, todayKey]);

  return (
    <BottomSheet open={open} onClose={onClose} title={t('planner.datePicker.title')}>
      <div className="px-4 pb-5">
        <PlannerCalendar
          month={month}
          onMonthChange={setMonth}
          minKey={minKey}
          maxKey={maxKey}
          todayKey={todayKey}
          selected={value ? [value] : []}
          onToggle={(key) => { onPick(key); onClose(); }}
          marks={marks}
          dateLocale={dateLocale}
        />
        <button
          type="button"
          onClick={() => { onPick(todayKey); onClose(); }}
          disabled={todayKey < minKey || todayKey > maxKey}
          className="dp-press mt-3 min-h-11 w-full rounded-dp-sm border border-dp-line bg-white text-[14px] font-bold text-dp-primary transition-colors hover:bg-dp-wash disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action"
        >
          {t('schedule.today')}
        </button>
      </div>
    </BottomSheet>
  );
}
