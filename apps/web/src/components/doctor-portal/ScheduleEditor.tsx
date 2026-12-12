'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { DAYS, type Day } from '@/lib/doctor-edit';
import { dayRuns, formatClock, scheduleRows, type Slot } from '@/lib/doctor-chamber-schedule';

const MAX_SLOTS = 14;
const WEEKDAYS: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** "Monday to Saturday" / "Monday, Wednesday" using the viewer's language. */
export function useDaysLabel() {
  const t = useT('doctorPortal');
  const name = (d: Day) => t(`days.${d}`);
  return (days: Day[]) =>
    dayRuns(days)
      .map((run) => {
        const first = run[0];
        const last = run[run.length - 1];
        return run.length >= 3 && first && last ? t('chambers.daysRange', { from: name(first), to: name(last) }) : run.map(name).join(', ');
      })
      .join(', ');
}

/**
 * Weekly timing editor: pick days, set one time range, add it. Days that share a time are added together,
 * and the saved timings read back as grouped rows ("Monday to Saturday 10:00 AM – 1:00 PM").
 */
export function ScheduleEditor({ slots, onChange }: { slots: Slot[]; onChange: (next: Slot[]) => void }) {
  const t = useT('doctorPortal');
  const daysLabel = useDaysLabel();
  const [days, setDays] = useState<Day[]>([]);
  const [open, setOpen] = useState('10:00');
  const [close, setClose] = useState('13:00');

  const rows = scheduleRows(slots);
  const validRange = open !== '' && close !== '' && open < close;
  const fresh = days.filter((d) => !slots.some((s) => s.day === d && s.open === open && s.close === close));
  const room = MAX_SLOTS - slots.length;
  const canAdd = validRange && fresh.length > 0 && fresh.length <= room;

  const toggleDay = (d: Day) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
  const preset = (from: string, to: string) => {
    setDays(WEEKDAYS);
    setOpen(from);
    setClose(to);
  };
  const add = () => {
    if (!canAdd) return;
    onChange([...slots, ...fresh.map((day) => ({ day, open, close }))]);
    setDays([]);
  };
  const removeRow = (row: { days: Day[]; open: string | null; close: string | null }) =>
    onChange(slots.filter((s) => !(row.days.includes(s.day) && s.open === row.open && s.close === row.close)));

  const timed = rows.filter((r) => r.open !== null);

  return (
    <div className="flex flex-col gap-4">
      {timed.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 px-3.5 py-3 text-[14px] leading-5 text-neutral-600">{t('chambers.noTimingYet')}</p>
      ) : (
        <ul className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 bg-white">
          {timed.map((row) => (
            <li key={row.days.join('-') + row.open} className="flex items-center gap-3 px-3.5 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold leading-5 text-neutral-900">{daysLabel(row.days)}</span>
                <span className="block text-[13px] leading-5 text-neutral-600">
                  {row.open && row.close ? t('chambers.timeRange', { open: formatClock(row.open), close: formatClock(row.close) }) : ''}
                </span>
              </span>
              <button
                type="button"
                onClick={() => removeRow(row)}
                aria-label={t('chambers.removeTiming', { days: daysLabel(row.days) })}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-emergency-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="rounded-2xl border border-dashed border-dp-action/40 bg-dp-wash/50 p-3.5">
        <p className="text-[13px] font-semibold text-neutral-800">{t('chambers.pickDays')}</p>
        <div className="mt-2 grid grid-cols-7 gap-1" role="group" aria-label={t('chambers.pickDays')}>
          {DAYS.map((d) => {
            const on = days.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                aria-label={t(`days.${d}`)}
                onClick={() => toggleDay(d)}
                className={
                  'min-h-11 rounded-xl border px-0.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary ' +
                  (on ? 'border-dp-action bg-dp-action text-white' : 'border-neutral-300 bg-white text-neutral-700')
                }
              >
                {t(`chambers.dayShort.${d}`)}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => preset('10:00', '13:00')} className="min-h-11 rounded-full border border-neutral-300 bg-white px-3.5 text-[13px] font-semibold text-neutral-800 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
            {t('chambers.presetMorning')}
          </button>
          <button type="button" onClick={() => preset('17:00', '20:00')} className="min-h-11 rounded-full border border-neutral-300 bg-white px-3.5 text-[13px] font-semibold text-neutral-800 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
            {t('chambers.presetEvening')}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-neutral-700">{t('chambers.opens')}</span>
            <input type="time" value={open} onChange={(e) => setOpen(e.target.value)} className="h-12 w-full rounded-xl border border-neutral-300 bg-white px-3 text-[15px] text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-neutral-700">{t('chambers.closes')}</span>
            <input type="time" value={close} onChange={(e) => setClose(e.target.value)} className="h-12 w-full rounded-xl border border-neutral-300 bg-white px-3 text-[15px] text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary" />
          </label>
        </div>
        {!validRange && <p role="alert" className="mt-2 text-[12px] text-emergency-600">{t('chambers.rangeInvalid')}</p>}

        <button
          type="button"
          disabled={!canAdd}
          onClick={add}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-dp-action text-[15px] font-semibold text-white transition-colors hover:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2 disabled:opacity-40"
        >
          <Plus className="h-5 w-5" aria-hidden />
          {t('chambers.addTiming')}
        </button>
        {room <= 0 && <p className="mt-2 text-[12px] text-neutral-600">{t('chambers.timingLimit')}</p>}
      </div>
    </div>
  );
}
