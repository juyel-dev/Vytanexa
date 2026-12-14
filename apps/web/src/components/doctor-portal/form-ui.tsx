'use client';

import type { ReactNode } from 'react';

/** A titled group of fields. Shared by the Doctor Mode forms so every form has the same rhythm. */
export function FormGroup({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="border-b border-neutral-200 pb-2">
        <h2 className="text-[18px] font-semibold tracking-tight text-neutral-950">{title}</h2>
        {note && <p className="mt-0.5 text-[13px] leading-5 text-neutral-600">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** A setting that matters, shown as a labelled switch with a plain-language consequence. */
export function ToggleCard({ checked, onChange, title, body, disabled }: { checked: boolean; onChange: (next: boolean) => void; title: string; body: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={
        'flex min-h-[72px] w-full items-center gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary disabled:opacity-50 ' +
        (checked ? 'border-dp-action/40 bg-dp-wash' : 'border-neutral-200 bg-white')
      }
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-5 text-neutral-900">{title}</span>
        <span className="mt-0.5 block text-[13px] leading-5 text-neutral-600">{body}</span>
      </span>
      <span aria-hidden className={'relative h-7 w-12 shrink-0 rounded-full transition-colors ' + (checked ? 'bg-dp-action' : 'bg-neutral-300')}>
        <span className={'absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ' + (checked ? 'left-[22px]' : 'left-0.5')} />
      </span>
    </button>
  );
}

/** Save area pinned to the bottom of a focused form: a status line on the left, the main action on the right. */
export function StickyActionBar({ status, children, aboveNavigation = false }: { status: string; children: ReactNode; aboveNavigation?: boolean }) {
  const position = aboveNavigation ? 'bottom-16 z-[310]' : 'bottom-0 z-navbar';
  return (
    <div className={`fixed ${position} left-1/2 flex w-full max-w-[480px] -translate-x-1/2 items-center gap-3 border-t border-neutral-200 bg-white/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur`}>
      <p className="min-w-0 flex-1 text-[13px] leading-5 text-neutral-600" aria-live="polite">
        {status}
      </p>
      {children}
    </div>
  );
}
