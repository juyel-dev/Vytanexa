'use client';

import { useState } from 'react';
import { CalendarX2, Clock, RotateCcw, Trash2 } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { formatMinutes, istNow, parseHHMM } from '@/lib/ist-time';
import { defaultExtraTimes, isTimeInPast } from '@/lib/planner';
import { isExtraSession } from '@/lib/doctor-schedule';
import type { DayItem } from '@/lib/doctor-schedule';
import { sessionRpcError, validateSessionForm } from '@/lib/session-manage';
import { defaultDayChamberId, withExistingChamber, type DayChamberOption } from '@/lib/day-change-chambers';

export type DaySheetState =
  | { kind: 'item'; item: DayItem; dateKey: string; dateLabel: string }
  | { kind: 'add'; dateKey: string; dateLabel: string };

type Step = 'menu' | 'cancel' | 'change';
type ChamberOption = DayChamberOption;

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary';
const INPUT = 'h-12 w-full rounded-xl border border-neutral-300 bg-white px-3 text-[15px] text-neutral-900 ' + FOCUS;
const OPTION = 'flex min-h-[64px] w-full items-center gap-3 rounded-2xl border border-dp-line bg-white px-4 py-3 text-left transition-colors hover:bg-dp-wash ' + FOCUS;

/**
 * One-day changes: cancel a session on a date, move it, restore the usual
 * schedule, or add an extra session. The weekly schedule is never touched.
 */
export function DayChangeSheet({
  state,
  chambers,
  onClose,
  onDone,
}: {
  state: DaySheetState | null;
  chambers: ChamberOption[];
  onClose: () => void;
  onDone: () => void;
}) {
  return (
    <BottomSheet
      open={state !== null}
      onClose={onClose}
      title={state?.kind === 'add' ? undefined : undefined}
    >
      {state && <Body key={state.kind === 'item' ? state.item.key : 'add'} state={state} chambers={chambers} onClose={onClose} onDone={onDone} />}
    </BottomSheet>
  );
}

function Body({ state, chambers, onClose, onDone }: { state: DaySheetState; chambers: ChamberOption[]; onClose: () => void; onDone: () => void }) {
  const t = useT('doctorPortal');
  const item = state.kind === 'item' ? state.item : null;
  const [step, setStep] = useState<Step>(state.kind === 'add' ? 'change' : 'menu');
  const chamberOptions = withExistingChamber(chambers, item?.chamberId ?? null);
  const [chamberId, setChamberId] = useState(defaultDayChamberId(item?.chamberId ?? null, chamberOptions));
  // An extra session on today starts at the next half hour, never at a time that has already gone.
  const [initialTimes] = useState(() => {
    const ist = istNow();
    return item ? { start: formatMinutes(item.startMin), end: formatMinutes(item.endMin) } : defaultExtraTimes(state.dateKey, ist.dateKey, ist.minutes);
  });
  const [start, setStart] = useState(initialTimes.start);
  const [end, setEnd] = useState(initialTimes.end);
  const [note, setNote] = useState(item?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wording = (e: ReturnType<typeof sessionRpcError>): string => {
    switch (e.kind) {
      case 'overlap':
        return e.clash
          ? t('schedule.manageSessions.err.overlap', { chamber: e.clash.chamber, start: formatClock(e.clash.start), end: formatClock(e.clash.end) })
          : t('schedule.manageSessions.err.overlapUnknown');
      case 'timeRange': return t('schedule.manageSessions.err.timeRange');
      case 'tooMany': return t('schedule.manageSessions.err.tooMany');
      case 'tooManyChanges': return t('schedule.day.err.tooManyChanges');
      case 'invalidDate': return t('schedule.day.err.invalidDate');
      case 'timeInPast': return t('schedule.day.err.timeInPast');
      case 'sessionOver': return t('schedule.day.err.sessionOver');
      case 'invalidDates': return t('schedule.day.err.invalidDates');
      case 'notOnDate': return t('schedule.day.err.notOnDate');
      case 'gone': return t('schedule.manageSessions.err.gone');
      case 'signedOut': return t('editErrors.signedOut');
      default: return t('editErrors.generic');
    }
  };

  const run = async (call: () => PromiseLike<{ error: { message?: string | null; details?: string | null } | null }>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const { error: rpcError } = await call();
    setBusy(false);
    if (rpcError) { setError(wording(sessionRpcError(rpcError))); return; }
    onDone();
  };

  const supabase = createClient();
  const trimmedNote = note.trim() === '' ? null : note.trim();

  const cancelDay = () =>
    run(() => supabase.rpc('doctor_set_schedule_exception', {
      p_kind: 'cancel', p_date: state.dateKey, p_session_id: item!.sessionId, p_chamber_id: null, p_start: null, p_end: null, p_note: trimmedNote,
    }));

  const saveChange = () => {
    const problem = validateSessionForm([1], start, end);
    if (problem || !chamberId) { setError(t('schedule.manageSessions.err.timeRange')); return; }
    const ist = istNow();
    if (isTimeInPast(state.dateKey, ist.dateKey, ist.minutes, parseHHMM(end) ?? 0)) { setError(t('schedule.day.err.timeInPast')); return; }
    return run(() => supabase.rpc('doctor_set_schedule_exception', {
      p_kind: item ? 'change' : 'add',
      p_date: state.dateKey,
      p_session_id: item ? item.sessionId : null,
      p_chamber_id: chamberId,
      p_start: start,
      p_end: end,
      p_note: trimmedNote,
    }));
  };

  const dropException = () => run(() => supabase.rpc('doctor_delete_schedule_exception', { p_id: item!.exceptionId! }));

  // Only a session added for today is an "extra"; for a later date it is just a session.
  const title = state.kind === 'add'
    ? (isExtraSession('added', state.dateKey, istNow().dateKey) ? t('schedule.day.addExtraTitle', { date: state.dateLabel }) : t('schedule.day.addTitle', { date: state.dateLabel }))
    : t('schedule.day.title');
  const canCancelOrChange = item && !item.cancelled && item.source !== 'added';

  return (
    <div className="flex flex-col gap-4 px-4 pb-5">
      <div>
        <h2 className="text-[17px] font-semibold text-dp-ink">{title}</h2>
        {item && (
          <p className="mt-0.5 text-[13px] text-dp-body">
            {state.dateLabel} · {formatClock(formatMinutes(item.startMin))} – {formatClock(formatMinutes(item.endMin))}
          </p>
        )}
      </div>

      {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] leading-5 text-rose-800">{error}</p>}

      {step === 'menu' && item && (
        <div className="flex flex-col gap-2">
          {canCancelOrChange && (
            <>
              <button type="button" className={OPTION} onClick={() => { setError(null); setStep('cancel'); }}>
                <CalendarX2 className="h-5 w-5 shrink-0 text-rose-600" aria-hidden />
                <span className="min-w-0"><span className="block text-[15px] font-semibold text-dp-ink">{t('schedule.day.cancel')}</span><span className="block text-[12px] leading-4 text-dp-body">{t('schedule.day.cancelHelp', { date: state.dateLabel })}</span></span>
              </button>
              <button type="button" className={OPTION} onClick={() => { setError(null); setStep('change'); }}>
                <Clock className="h-5 w-5 shrink-0 text-dp-primary" aria-hidden />
                <span className="min-w-0"><span className="block text-[15px] font-semibold text-dp-ink">{t('schedule.day.change')}</span><span className="block text-[12px] leading-4 text-dp-body">{t('schedule.day.changeHelp', { date: state.dateLabel })}</span></span>
              </button>
            </>
          )}
          {item.exceptionId && item.source !== 'added' && (
            <button type="button" className={OPTION} onClick={dropException} disabled={busy}>
              <RotateCcw className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden />
              <span className="min-w-0"><span className="block text-[15px] font-semibold text-dp-ink">{t('schedule.day.restore')}</span><span className="block text-[12px] leading-4 text-dp-body">{t('schedule.day.restoreHelp', { date: state.dateLabel })}</span></span>
            </button>
          )}
          {item.source === 'added' && item.exceptionId && (
            <button type="button" className={OPTION} onClick={dropException} disabled={busy}>
              <Trash2 className="h-5 w-5 shrink-0 text-rose-600" aria-hidden />
              <span className="text-[15px] font-semibold text-dp-ink">{t('schedule.day.removeExtra')}</span>
            </button>
          )}
          <button type="button" onClick={onClose} className={'mt-1 min-h-12 rounded-2xl border border-neutral-300 bg-white text-[15px] font-semibold text-neutral-800 ' + FOCUS}>
            {t('schedule.day.close')}
          </button>
        </div>
      )}

      {step === 'cancel' && (
        <div className="flex flex-col gap-3">
          <p className="text-[13px] leading-5 text-dp-body">{t('schedule.day.cancelHelp', { date: state.dateLabel })}</p>
          <NoteField note={note} setNote={setNote} t={t} />
          <Footer
            secondary={t('schedule.day.back')}
            onSecondary={() => { setError(null); setStep('menu'); }}
            primary={busy ? t('schedule.day.working') : t('schedule.day.confirmCancel')}
            onPrimary={cancelDay}
            busy={busy}
            danger
          />
        </div>
      )}

      {step === 'change' && (
        <div className="flex flex-col gap-3">
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-neutral-700">{t('schedule.day.chamber')}</span>
            <select value={chamberId} onChange={(e) => setChamberId(e.target.value)} className={INPUT}>
              {chamberOptions.map((c) => <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' · ' + t('chambers.hiddenTag')}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-neutral-700">{t('schedule.manageSessions.start')}</span>
              <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className={INPUT} />
            </label>
            <label className="block">
              <span className="mb-1 block text-[12px] font-semibold text-neutral-700">{t('schedule.manageSessions.end')}</span>
              <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={INPUT} />
            </label>
          </div>
          <NoteField note={note} setNote={setNote} t={t} />
          <Footer
            secondary={state.kind === 'add' ? t('schedule.day.close') : t('schedule.day.back')}
            onSecondary={() => { if (state.kind === 'add') onClose(); else { setError(null); setStep('menu'); } }}
            primary={busy ? t('schedule.manageSessions.saving') : t('schedule.manageSessions.save')}
            onPrimary={saveChange}
            busy={busy}
          />
        </div>
      )}
    </div>
  );
}

type TFn = ReturnType<typeof useT>;

function NoteField({ note, setNote, t }: { note: string; setNote: (v: string) => void; t: TFn }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-neutral-700">{t('schedule.day.note')}</span>
      <input
        type="text"
        value={note}
        maxLength={200}
        onChange={(e) => setNote(e.target.value)}
        placeholder={t('schedule.day.notePlaceholder')}
        className={INPUT}
      />
      <span className="mt-1 block text-[12px] text-dp-muted">{t('schedule.day.noteHint')}</span>
    </label>
  );
}

function Footer({ secondary, onSecondary, primary, onPrimary, busy, danger }: { secondary: string; onSecondary: () => void; primary: string; onPrimary: () => void; busy: boolean; danger?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-2 pt-1">
      <button type="button" onClick={onSecondary} disabled={busy} className={'min-h-12 rounded-2xl border border-neutral-300 bg-white text-[15px] font-semibold text-neutral-800 disabled:opacity-50 ' + FOCUS}>
        {secondary}
      </button>
      <button
        type="button"
        onClick={onPrimary}
        disabled={busy}
        className={'min-h-12 rounded-2xl px-2 text-[15px] font-semibold text-white transition-colors disabled:opacity-60 ' + FOCUS + ' ' + (danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-dp-action hover:bg-dp-action-dark')}
      >
        {primary}
      </button>
    </div>
  );
}
