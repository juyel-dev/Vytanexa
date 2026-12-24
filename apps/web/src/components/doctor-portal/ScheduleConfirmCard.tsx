'use client';

import { useEffect, useState } from 'react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { useFormatter } from '@/lib/i18n-client';

const ASK_AFTER_MS = 30 * 24 * 60 * 60 * 1000;
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;
const snoozeKey = 'scheduleConfirmSnoozedUntil';

/** Monthly one-tap "my schedule is still right". Hidden if the table cannot be read. */
export function ScheduleConfirmCard({ onChange }: { onChange: () => void }) {
  const t = useT('doctorPortal');
  const format = useFormatter();
  const [state, setState] = useState<{ at: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [snoozed, setSnoozed] = useState(false);

  useEffect(() => {
    let live = true;
    try {
      const until = Number(window.localStorage.getItem(snoozeKey) ?? 0);
      if (until > Date.now()) setSnoozed(true);
    } catch {}
    void (async () => {
      const supabase = createClient();
      const account = await supabase.from('doctor_accounts').select('doctor_id').limit(1).maybeSingle();
      if (!account.data) return;
      const { data, error } = await supabase.from('doctor_schedule_confirmations')
        .select('confirmed_at').eq('doctor_id', account.data.doctor_id).maybeSingle();
      if (live && !error) setState({ at: data?.confirmed_at ?? null });
    })();
    return () => {
      live = false;
    };
  }, []);

  if (!state || snoozed) return null;

  const date = state.at
    ? format.dateTime(new Date(state.at), { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })
    : null;

  if (state.at && Date.now() - new Date(state.at).getTime() < ASK_AFTER_MS) {
    return <p role="status" className="mt-3 text-[12px] font-semibold text-dp-muted">{t('confirmSchedule.done', { date: date! })}</p>;
  }

  const confirm = async () => {
    setBusy(true);
    setFailed(false);
    const { data, error } = await createClient().rpc('doctor_confirm_schedule');
    setBusy(false);
    if (error) setFailed(true);
    else setState({ at: data });
  };

  const remindLater = () => {
    try {
      window.localStorage.setItem(snoozeKey, String(Date.now() + SNOOZE_MS));
    } catch {}
    setSnoozed(true);
  };

  return (
    <section className="mt-3 rounded-dp-lg border border-dp-line bg-white p-4 shadow-dp-rest">
      <h2 className="text-[15px] font-bold text-dp-ink">{t('confirmSchedule.title')}</h2>
      <p className="mt-1 text-[12px] leading-5 text-dp-muted">{t('confirmSchedule.body')}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={busy} onClick={confirm} className="h-12 flex-1 rounded-dp-md bg-dp-action text-[14px] font-bold text-white disabled:opacity-40">
          {t('confirmSchedule.yes')}
        </button>
        <button type="button" onClick={onChange} className="h-12 flex-1 rounded-dp-md border border-dp-line bg-white text-[14px] font-bold text-dp-ink">
          {t('confirmSchedule.change')}
        </button>
      </div>
      <button type="button" onClick={remindLater} className="mt-2 h-11 w-full rounded-dp-md text-[13px] font-semibold text-dp-muted hover:text-dp-ink">
        {t('confirmSchedule.later')}
      </button>
      {failed && <p role="alert" className="mt-2 text-[12px] font-semibold text-rose-700">{t('confirmSchedule.failed')}</p>}
    </section>
  );
}
