'use client';

import { useRef, type KeyboardEvent } from 'react';

type Tab<T extends string> = { value: T; label: string };

/**
 * Segmented control with one indicator that slides (spring easing) to the
 * active tab instead of each tab swapping its own background. Arrow keys,
 * Home and End move between tabs; only the active tab is in the tab order.
 */
export function SlidingTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
}: {
  tabs: Tab<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(0, tabs.findIndex((t) => t.value === value));

  const move = (to: number) => {
    const next = tabs[(to + tabs.length) % tabs.length]!;
    onChange(next.value);
    refs.current[(to + tabs.length) % tabs.length]?.focus();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); move(index + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); move(index - 1); }
    else if (e.key === 'Home') { e.preventDefault(); move(0); }
    else if (e.key === 'End') { e.preventDefault(); move(tabs.length - 1); }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className="relative grid rounded-full bg-dp-tint p-1 shadow-[inset_0_1px_2px_rgba(16,35,76,.06)]"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-1 left-1 rounded-full bg-dp-action shadow-dp-raised transition-transform duration-[420ms] ease-dp-spring motion-reduce:transition-none"
        style={{ width: `calc((100% - 0.5rem) / ${tabs.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {tabs.map((tab, i) => {
        const active = i === index;
        return (
          <button
            key={tab.value}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.value)}
            className={
              'dp-press relative z-10 min-h-11 rounded-full text-[14px] font-bold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action focus-visible:ring-offset-1 ' +
              (active ? 'text-white' : 'text-dp-body hover:text-dp-ink')
            }
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
