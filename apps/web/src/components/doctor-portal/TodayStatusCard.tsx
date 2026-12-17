'use client';

import { useState } from 'react';
import { CalendarOff, Clock4, Undo2 } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { LATE_OPTIONS, cardMode, dayStatusError, type DayStatus } from '@/lib/day-status';

type Sheet = 'late' | 'off' | null;

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action';
const ACTION = 'dp-press flex min-h-[56px] w-full items-center gap-3 rounded-dp-lg border border-dp-line bg-white px-4 py-2.5 text-left shadow-dp-rest transition-colors hover:bg-dp-wash ' + FOCUS;

/**
 * Today only. Two one-tap ways to tell patients the day is different:
 * "Running late" (15 to 90 minutes) and "Not sitting today". Once one is set
 * the card turns into a banner with Undo, so nothing is a dead end.
 * The card is hidden when there is nothing left to be late for.
 */
export function TodayStatusCard({ status, remaining, onChanged }: { status: DayStatus; remaining: number; onChanged: () => void }) {
  const t = useT('doctorPortal');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mode = cardMode(status, remaining);
  if (mode === 'hidden') return null;

  const wording = (kind: ReturnType<typeof dayStatusError>) => {
    switch (kind) {
      case 'noSessionsLeft': return t('schedule.dayStatus.err.noSessionsLeft');
      case 'alreadyOff': return t('schedule.dayStatus.err.alreadyOff');
      case 'hasCustomChanges': return t('schedule.dayStatus.err.hasCustomChanges');
      case 'invalidMinutes': return t('schedule.dayStatus.err.invalidMinutes');
      case 'nothingToUndo': return t('schedule.dayStatus.err.nothingToUndo');
      case 'signedOut': return t('editErrors.signedOut');
      default: return t('editErrors.generic');
    }
  };

  const run = async (call: () => PromiseLike<{ error: { message?: string | null } | null }>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const { error: rpcError } = await call();
    setBusy(false);
    if (rpcError) { setError(wording(dayStatusError(rpcError))); return; }
    setSheet(null);
    onChanged();
  };

  const supabase = createClient();
  const setLate = (minutes: number) => run(() => supabase.rpc('doctor_set_day_status', { p_kind: 'late', p_late_minutes: minutes }));
  const setOff = () => run(() => supabase.rpc('doctor_set_day_status', { p_kind: 'off', p_late_minutes: null }));
  const undo = () => run(() => supabase.rpc('doctor_clear_day_status'));
  const close = () => { if (!busy) { setSheet(null); setError(null); } };

  return (
    <div className="mt-4">
      {mode === 'actions' && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={ACTION} onClick={() => { setError(null); setSheet('late'); }}>
            <Clock4 className="h-5 w-5 shrink-0 text-amber-600" aria-hidden />
            <span className="text-[14px] font-semibold leading-5 text-dp-ink">{t('schedule.dayStatus.late')}</span>
          </button>
          <button type="button" className={ACTION} onClick={() => { setError(null); setSheet('off'); }}>
            <CalendarOff className="h-5 w-5 shrink-0 text-rose-600" aria-hidden />
            <span className="text-[14px] font-semibold leading-5 text-dp-ink">{t('schedule.dayStatus.off')}</span>
          </button>
        </div>
      )}

      {mode === 'late' && status?.kind === 'late' && (
        <Banner tone="amber" icon={<Clock4 className="h-5 w-5 shrink-0 text-amber-700" aria-hidden />}
          title={t('schedule.dayStatus.lateActive', { minutes: status.minutes })} body={t('schedule.dayStatus.lateBody')}
          error={error}>
          <button type="button" onClick={() => { setError(null); setSheet('late'); }} className={'dp-press min-h-11 rounded-full border border-amber-300 bg-white px-4 text-[13px] font-bold text-amber-900 ' + FOCUS}>{t('schedule.dayStatus.change')}</button>
          <UndoButton busy={busy} onClick={undo} label={t('schedule.dayStatus.undo')} />
        </Banner>
      )}

      {mode === 'off' && (
        <Banner tone="rose" icon={<CalendarOff className="h-5 w-5 shrink-0 text-rose-700" aria-hidden />}
          title={t('schedule.dayStatus.offActive')} body={t('schedule.dayStatus.offBody')} error={error}>
          <UndoButton busy={busy} onClick={undo} label={t('schedule.dayStatus.undoOff')} />
        </Banner>
      )}

      <BottomSheet open={sheet === 'late'} onClose={close}>
        <div className="flex flex-col gap-3 px-4 pb-5">
          <div>
            <h2 className="text-[17px] font-semibold text-dp-ink">{t('schedule.dayStatus.lateTitle')}</h2>
            <p className="mt-0.5 text-[13px] leading-5 text-dp-body">{t('schedule.dayStatus.lateHelp')}</p>
          </div>
          {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] leading-5 text-rose-800">{error}</p>}
          <div className="grid grid-cols-2 gap-2">
            {LATE_OPTIONS.map((m) => {
              const selected = status?.kind === 'late' && status.minutes === m;
              return (
                <button key={m} type="button" disabled={busy} onClick={() => setLate(m)} aria-pressed={selected}
                  className={'dp-press min-h-14 rounded-dp-lg border text-[16px] font-bold transition-colors disabled:opacity-60 ' + FOCUS + ' ' + (selected ? 'border-dp-action bg-dp-action text-white' : 'border-dp-line bg-white text-dp-ink hover:bg-dp-wash')}>
                  {t('schedule.dayStatus.minutes', { minutes: m })}
                </button>
              );
            })}
          </div>
          <button type="button" onClick={close} disabled={busy} className={'min-h-12 rounded-2xl border border-neutral-300 bg-white text-[15px] font-semibold text-neutral-800 disabled:opacity-50 ' + FOCUS}>{t('schedule.day.close')}</button>
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === 'off'} onClose={close}>
        <div className="flex flex-col gap-3 px-4 pb-5">
          <div>
            <h2 className="text-[17px] font-semibold text-dp-ink">{t('schedule.dayStatus.offTitle')}</h2>
            <p className="mt-0.5 text-[13px] leading-5 text-dp-body">{t('schedule.dayStatus.offHelp')}</p>
          </div>
          {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] leading-5 text-rose-800">{error}</p>}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onClick={close} disabled={busy} className={'min-h-12 rounded-2xl border border-neutral-300 bg-white text-[15px] font-semibold text-neutral-800 disabled:opacity-50 ' + FOCUS}>{t('schedule.day.back')}</button>
            <button type="button" onClick={setOff} disabled={busy} className={'min-h-12 rounded-2xl bg-rose-600 px-2 text-[15px] font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60 ' + FOCUS}>{busy ? t('schedule.day.working') : t('schedule.dayStatus.offConfirm')}</button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}

function UndoButton({ busy, onClick, label }: { busy: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} disabled={busy} className={'dp-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-dp-ink ring-1 ring-dp-line disabled:opacity-60 ' + FOCUS}>
      <Undo2 className="h-4 w-4" aria-hidden />{label}
    </button>
  );
}

function Banner({ tone, icon, title, body, error, children }: { tone: 'amber' | 'rose'; icon: React.ReactNode; title: string; body: string; error: string | null; children: React.ReactNode }) {
  return (
    <div className={'rounded-dp-lg border p-3.5 ' + (tone === 'amber' ? 'border-amber-200 bg-amber-50' : 'border-rose-200 bg-rose-50')}>
      <div className="flex items-start gap-3">
        {icon}
        <div className="min-w-0">
          <p className="text-[15px] font-semibold leading-5 text-dp-ink">{title}</p>
          <p className="mt-0.5 text-[13px] leading-5 text-dp-body">{body}</p>
        </div>
      </div>
      {error && <p role="alert" className="mt-2 rounded-xl bg-white/70 px-3 py-2 text-[13px] leading-5 text-rose-800">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
