'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DAY_LABELS, OPEN_FROM, OPEN_TO, toTime, validity, type ScheduleAction } from '@/lib/admin-schedule';

export type ManagedSession = { id: string; chamber_id: string; weekday: number; start_min: number; end_min: number; effective_from: string; effective_to: string };
export type ManagedException = { id: string; on_date: string; kind: string; session_id: string | null; start_min: number | null; end_min: number | null };
type Props = {
  doctorId: string; today: string;
  chambers: { id: string; chamber_name: string }[];
  sessions: ManagedSession[]; exceptions: ManagedException[];
  dayStatus: { kind: string; late_minutes: number | null } | null;
};
type Draft = { sessionId?: string; chamberId: string; weekdays: number[]; start: string; end: string; from: string; to: string };

const BADGE = { current: ['চলছে', 'bg-life-50 text-life-800'], upcoming: ['আসছে', 'bg-brand-100 text-brand-600'], expired: ['মেয়াদ শেষ', 'bg-neutral-100 text-emergency-700'] } as const;
const FIELD = 'h-11 rounded-md border border-admin-border bg-white px-3 text-admin-body';
const BTN = 'inline-flex min-h-11 items-center rounded-md border border-admin-border bg-white px-3 text-admin-small text-neutral-700 hover:bg-neutral-50 disabled:opacity-50';
const KIND: Record<string, string> = { cancel: 'বন্ধ', change: 'সময় বদল', add: 'অতিরিক্ত' };

export function ScheduleManager({ doctorId, today, chambers, sessions, exceptions, dayStatus }: Props) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [cancel, setCancel] = useState<{ sessionId: string; date: string } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  async function send(body: ScheduleAction): Promise<boolean> {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/doctors/${doctorId}/schedule`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok) {
        toast.push((await res.json().catch(() => null))?.error ?? 'কাজটি হয়নি', 'error');
        return false;
      }
      toast.push('সংরক্ষণ হয়েছে');
      router.refresh();
      return true;
    } catch {
      toast.push('সংযোগ সমস্যা, আবার চেষ্টা করুন', 'error');
      return false;
    } finally {
      setBusy(false);
    }
  }

  const describe = (id: string | null) => {
    const s = sessions.find((x) => x.id === id);
    return s ? `${DAY_LABELS[s.weekday - 1]} ${toTime(s.start_min)}–${toTime(s.end_min)}` : '';
  };

  const form = draft && (
    <form
      className="mt-3 flex flex-col gap-3 rounded-md border border-admin-border bg-neutral-50 p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await send({ action: 'save_session', ...draft, from: draft.from || OPEN_FROM, to: draft.to || OPEN_TO })) setDraft(null);
      }}
    >
      <div className="flex flex-wrap gap-1" role="group" aria-label="দিন">
        {DAY_LABELS.map((label, i) => {
          const on = draft.weekdays.includes(i + 1);
          return (
            <button key={label} type="button" aria-pressed={on} className={`${BTN} ${on ? '!bg-brand-600 !text-white' : ''}`}
              onClick={() => setDraft({ ...draft, weekdays: draft.sessionId ? [i + 1] : on ? draft.weekdays.filter((d) => d !== i + 1) : [...draft.weekdays, i + 1] })}>
              {label}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-end gap-3 text-admin-small text-neutral-700">
        <label className="flex flex-col gap-1">শুরু<input type="time" required className={FIELD} value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} /></label>
        <label className="flex flex-col gap-1">শেষ<input type="time" required className={FIELD} value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} /></label>
        <label className="flex flex-col gap-1">কবে থেকে (ফাঁকা = এখনই)<input type="date" className={FIELD} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></label>
        <label className="flex flex-col gap-1">কবে পর্যন্ত (ফাঁকা = চলবে)<input type="date" className={FIELD} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></label>
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={busy || draft.weekdays.length === 0} className={`${BTN} !bg-brand-600 !text-white`}>সময়সূচি সংরক্ষণ করুন</button>
        <button type="button" className={BTN} onClick={() => setDraft(null)}>বাতিল</button>
      </div>
    </form>
  );

  return (
    <section className="mt-8 flex flex-col gap-4" aria-labelledby="schedule-manager">
      <div>
        <h2 id="schedule-manager" className="text-admin-h1 text-neutral-900">সময়সূচি</h2>
        <p className="text-admin-small text-neutral-500">এখানকার পরিবর্তন সাথে সাথে সংরক্ষণ হয়, উপরের ফর্মের বোতাম লাগে না।</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-md border border-admin-border bg-white p-4">
        <span className="mr-auto text-admin-body text-neutral-900">
          আজ: {!dayStatus ? 'স্বাভাবিক' : dayStatus.kind === 'off' ? 'বসবেন না' : `${dayStatus.late_minutes} মিনিট দেরি`}
        </span>
        {([15, 30, 60, 90] as const).map((m) => (
          <button key={m} type="button" disabled={busy} className={BTN} onClick={() => send({ action: 'day_late', minutes: m })}>{m} মি. দেরি</button>
        ))}
        <button type="button" disabled={busy} className={BTN} onClick={() => send({ action: 'day_off' })}>আজ বন্ধ</button>
        {dayStatus && <button type="button" disabled={busy} className={BTN} onClick={() => send({ action: 'clear_day' })}>স্বাভাবিক করুন</button>}
      </div>

      {chambers.length === 0 && <p className="text-admin-body text-neutral-500">আগে উপরের ফর্মে একটি চেম্বার যোগ করে সংরক্ষণ করুন।</p>}

      {chambers.map((ch) => {
        const rows = sessions.filter((s) => s.chamber_id === ch.id).sort((a, b) => a.weekday - b.weekday || a.start_min - b.start_min);
        const live = rows.some((s) => validity(s.effective_from, s.effective_to, today) === 'current');
        return (
          <div key={ch.id} className="rounded-md border border-admin-border bg-white p-4">
            <h3 className="text-admin-body font-semibold text-neutral-900">{ch.chamber_name}</h3>
            {!live && <p className="mt-1 text-admin-small text-emergency-700">আজ চালু কোনো সময়সূচি নেই, তাই রোগী সময় দেখতে পাচ্ছেন না।</p>}
            <ul className="mt-2 divide-y divide-admin-border">
              {rows.map((s) => {
                const [label, tone] = BADGE[validity(s.effective_from, s.effective_to, today)];
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-2 py-2">
                    <span className="mr-auto text-admin-body text-neutral-900">
                      {describe(s.id)} <span className={`rounded px-2 py-0.5 text-admin-small ${tone}`}>{label}</span>
                      {(s.effective_from !== OPEN_FROM || s.effective_to !== OPEN_TO) && (
                        <span className="block text-admin-small text-neutral-500">
                          {s.effective_from !== OPEN_FROM && `${s.effective_from} থেকে `}{s.effective_to !== OPEN_TO && `${s.effective_to} পর্যন্ত`}
                        </span>
                      )}
                    </span>
                    <button type="button" className={BTN} onClick={() => setDraft({ sessionId: s.id, chamberId: ch.id, weekdays: [s.weekday], start: toTime(s.start_min), end: toTime(s.end_min), from: s.effective_from === OPEN_FROM ? '' : s.effective_from, to: s.effective_to === OPEN_TO ? '' : s.effective_to })}>বদলান</button>
                    <button type="button" className={BTN} onClick={() => setCancel({ sessionId: s.id, date: '' })}>একদিন বন্ধ</button>
                    <button type="button" className={`${BTN} !text-emergency-700`} onClick={() => setRemoving(s.id)}>মুছুন</button>
                    {cancel?.sessionId === s.id && (
                      <form className="flex w-full flex-wrap items-center gap-2" onSubmit={async (e) => { e.preventDefault(); if (await send({ action: 'cancel_date', ...cancel })) setCancel(null); }}>
                        <input type="date" required min={today} aria-label="কোন তারিখে বন্ধ" className={FIELD} value={cancel.date} onChange={(e) => setCancel({ ...cancel, date: e.target.value })} />
                        <button type="submit" disabled={busy} className={BTN}>ওই দিন বন্ধ করুন</button>
                        <button type="button" className={BTN} onClick={() => setCancel(null)}>বাতিল</button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
            {draft?.chamberId === ch.id ? form : (
              <button type="button" className={`${BTN} mt-2`} onClick={() => setDraft({ chamberId: ch.id, weekdays: [], start: '17:00', end: '20:00', from: '', to: '' })}>সময় যোগ করুন</button>
            )}
          </div>
        );
      })}

      {exceptions.length > 0 && (
        <div className="rounded-md border border-admin-border bg-white p-4">
          <h3 className="text-admin-body font-semibold text-neutral-900">তারিখ অনুযায়ী পরিবর্তন</h3>
          <ul className="mt-2 divide-y divide-admin-border">
            {exceptions.map((x) => (
              <li key={x.id} className="flex items-center gap-2 py-2 text-admin-body text-neutral-700">
                <span className="mr-auto">{x.on_date}: {KIND[x.kind] ?? x.kind} {describe(x.session_id)} {x.start_min != null && x.end_min != null && `(${toTime(x.start_min)}–${toTime(x.end_min)})`}</span>
                <button type="button" disabled={busy} className={BTN} onClick={() => send({ action: 'delete_exception', exceptionId: x.id })}>সরান</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={removing !== null}
        title="সময়সূচি মুছবেন?"
        description={`${describe(removing)} এবং এর তারিখ অনুযায়ী পরিবর্তনগুলো স্থায়ীভাবে মুছে যাবে।`}
        confirmLabel="মুছুন"
        busy={busy}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => { if (removing && (await send({ action: 'delete_session', sessionId: removing }))) setRemoving(null); }}
      />
    </section>
  );
}
