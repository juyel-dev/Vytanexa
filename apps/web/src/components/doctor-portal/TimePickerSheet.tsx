'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useT } from '@vytanexa/i18n/client';
import { BottomSheet } from '@/components/ui/BottomSheet';
import {
  WHEEL_HOURS, WHEEL_MINUTES, WHEEL_PERIODS, durationMinutes, format12, fromWheel, toWheel,
  type Period, type WheelTime,
} from '@/lib/time-wheel';

const ITEM = 44; // px per row
const ROWS = 5; // rows visible; the selected one is the middle row
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action';

type Item<V> = { value: V; label: string };

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** One scroll-snap wheel. The row nearest the centre is the value. */
function Wheel<V extends string | number>({
  label, items, value, onChange,
}: {
  label: string;
  items: Item<V>[];
  value: V;
  onChange: (v: V) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const index = Math.max(0, items.findIndex((i) => i.value === value));

  const scrollToIndex = useCallback((i: number, smooth: boolean) => {
    ref.current?.scrollTo({ top: i * ITEM, behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
  }, []);

  // Put the selected row in the middle before the first paint.
  useLayoutEffect(() => { scrollToIndex(index, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Keep the wheel in sync when the value changes from outside (click, keyboard, reopen).
  useEffect(() => {
    const el = ref.current;
    if (el && Math.round(el.scrollTop / ITEM) !== index) scrollToIndex(index, true);
  }, [index, scrollToIndex]);
  useEffect(() => () => clearTimeout(settle.current), []);

  const onScroll = () => {
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const i = Math.min(items.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM)));
      const next = items[i];
      if (next && next.value !== value) onChange(next.value);
    }, 70);
  };

  const step = (delta: number) => {
    const i = Math.min(items.length - 1, Math.max(0, index + delta));
    const next = items[i];
    if (next) { onChange(next.value); scrollToIndex(i, true); }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const map: Record<string, () => void> = {
      ArrowUp: () => step(-1), ArrowDown: () => step(1),
      PageUp: () => step(-5), PageDown: () => step(5),
      Home: () => step(-items.length), End: () => step(items.length),
    };
    const fn = map[e.key];
    if (fn) { e.preventDefault(); fn(); }
  };

  return (
    <div className="relative min-w-0 flex-1">
      <div
        ref={ref}
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-activedescendant={`${label}-${String(value)}`}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        className={'relative z-10 snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-dp-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ' + FOCUS}
        style={{
          height: ITEM * ROWS,
          paddingBlock: ITEM * ((ROWS - 1) / 2),
          maskImage: 'linear-gradient(to bottom, transparent, #000 32%, #000 68%, transparent)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 32%, #000 68%, transparent)',
        }}
      >
        {items.map((item, i) => {
          const selected = item.value === value;
          return (
            <div
              key={String(item.value)}
              id={`${label}-${String(item.value)}`}
              role="option"
              aria-selected={selected}
              onClick={() => { onChange(item.value); scrollToIndex(i, true); }}
              className={'flex snap-center items-center justify-center text-[22px] tabular-nums transition-colors duration-150 ' + (selected ? 'font-bold text-dp-ink' : 'font-medium text-dp-muted')}
              style={{ height: ITEM }}
            >
              {item.label}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Three-wheel time picker (hour, minute, AM/PM) in a bottom sheet. Cancel keeps the old value; Done applies. */
export function TimePickerSheet({
  open, onClose, onDone, value, title,
}: {
  open: boolean;
  onClose: () => void;
  /** Called with a 24-hour "HH:mm" value. */
  onDone: (hhmm: string) => void;
  value: string;
  title: string;
}) {
  const t = useT('doctorPortal');
  const [draft, setDraft] = useState<WheelTime>(() => toWheel(value) ?? { hour: 10, minute: 0, period: 'AM' });
  useEffect(() => { if (open) setDraft(toWheel(value) ?? { hour: 10, minute: 0, period: 'AM' }); }, [open, value]);

  const hours: Item<number>[] = WHEEL_HOURS.map((h) => ({ value: h, label: String(h) }));
  const minutes: Item<number>[] = WHEEL_MINUTES.map((m) => ({ value: m, label: pad2(m) }));
  const periods: Item<Period>[] = WHEEL_PERIODS.map((p) => ({ value: p, label: t(p === 'AM' ? 'timePicker.am' : 'timePicker.pm') }));

  return (
    <BottomSheet open={open} onClose={onClose} title={title}>
      <div className="pb-1">
        <p className="text-center text-[28px] font-bold tabular-nums text-dp-ink" aria-live="polite">
          {format12(fromWheel(draft))}
        </p>
        <div className="relative mt-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 z-0 -translate-y-1/2 rounded-dp-md bg-dp-tint"
            style={{ height: ITEM }}
          />
          <div className="relative flex gap-1" role="group" aria-label={title}>
            <Wheel label={t('timePicker.hour')} items={hours} value={draft.hour} onChange={(hour) => setDraft((d) => ({ ...d, hour }))} />
            <Wheel label={t('timePicker.minute')} items={minutes} value={draft.minute} onChange={(minute) => setDraft((d) => ({ ...d, minute }))} />
            <Wheel label={t('timePicker.period')} items={periods} value={draft.period} onChange={(period) => setDraft((d) => ({ ...d, period }))} />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClose}
            className={'dp-press min-h-12 rounded-dp-md border border-dp-line bg-white text-[15px] font-bold text-dp-ink transition-colors hover:bg-dp-wash ' + FOCUS}
          >
            {t('timePicker.cancel')}
          </button>
          <button
            type="button"
            onClick={() => { onDone(fromWheel(draft)); onClose(); }}
            className={'dp-press min-h-12 rounded-dp-md bg-dp-action text-[15px] font-bold text-white transition-colors hover:bg-dp-action-dark ' + FOCUS}
          >
            {t('timePicker.done')}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

/** Tappable card showing a time; opens the wheel picker. */
export function TimeField({
  label, value, onChange, invalid,
}: {
  label: string;
  value: string;
  onChange: (hhmm: string) => void;
  invalid?: boolean;
}) {
  const t = useT('doctorPortal');
  const [open, setOpen] = useState(false);
  const shown = format12(value);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-invalid={invalid || undefined}
        className={'dp-press flex min-h-[64px] w-full flex-col items-start justify-center rounded-dp-md border bg-white px-3.5 py-2 text-left transition-colors hover:bg-dp-wash ' + FOCUS + ' ' + (invalid ? 'border-emergency-600' : 'border-dp-line')}
      >
        <span className="text-[12px] font-bold text-dp-body">{label}</span>
        <span className={'mt-0.5 text-[20px] font-bold tabular-nums ' + (shown ? 'text-dp-ink' : 'text-dp-muted')}>
          {shown || t('timePicker.set')}
        </span>
      </button>
      <TimePickerSheet open={open} onClose={() => setOpen(false)} onDone={onChange} value={value} title={label} />
    </>
  );
}

/** Start and End cards side by side, with live length or range feedback. Validation on save is unchanged. */
export function TimeRangeFields({
  start, end, onStart, onEnd, startLabel, endLabel,
}: {
  start: string;
  end: string;
  onStart: (v: string) => void;
  onEnd: (v: string) => void;
  startLabel: string;
  endLabel: string;
}) {
  const t = useT('doctorPortal');
  const mins = durationMinutes(start, end);
  const bothSet = !!toWheel(start) && !!toWheel(end);
  const invalid = bothSet && mins === null;
  let length = '';
  if (mins !== null) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    length = h && m ? t('timePicker.lengthHM', { h, m }) : h ? t('timePicker.lengthH', { h }) : t('timePicker.lengthM', { m });
  }
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <TimeField label={startLabel} value={start} onChange={onStart} invalid={invalid} />
        <TimeField label={endLabel} value={end} onChange={onEnd} invalid={invalid} />
      </div>
      {invalid && <p role="alert" className="mt-1.5 text-[12px] font-medium text-emergency-600">{t('timePicker.endAfterStart')}</p>}
      {length && <p className="mt-1.5 text-[12px] font-medium text-dp-muted">{t('timePicker.lasts', { length })}</p>}
    </div>
  );
}
