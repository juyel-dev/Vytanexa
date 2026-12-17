'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { CARD } from '@/components/doctor-portal/overview-ui';
import { OUTCOMES, outcomeError, type Outcome } from '@/lib/lead-outcome';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-action';

/**
 * Optional, one-tap record of what happened after the doctor got in touch.
 * Tap an option to save it, tap it again to clear it. Private to the doctor; patients never see it.
 */
export function RequestOutcome({ leadId, initial }: { leadId: string; initial: Outcome | null }) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [value, setValue] = useState<Outcome | null>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const label: Record<Outcome, string> = { came: t('requests.outcome.came'), no_show: t('requests.outcome.noShow'), not_interested: t('requests.outcome.notInterested') };

  const choose = async (next: Outcome) => {
    if (busy) return;
    const target = value === next ? null : next;
    setBusy(true);
    setError(null);
    setSaved(false);
    const { error: rpcError } = await createClient().rpc('doctor_set_lead_outcome', { p_lead_id: leadId, p_outcome: target });
    setBusy(false);
    if (rpcError) {
      const kind = outcomeError(rpcError);
      setError(kind === 'notContacted' ? t('requests.outcome.errNotContacted') : kind === 'notFound' ? t('requests.outcome.errNotFound') : kind === 'signedOut' ? t('editErrors.signedOut') : t('editErrors.generic'));
      return;
    }
    setValue(target);
    setSaved(target !== null);
    router.refresh();
  };

  return (
    <section className={CARD + ' p-4'} aria-label={t('requests.outcome.title')}>
      <h2 className="text-[15px] font-semibold leading-5 text-neutral-950">{t('requests.outcome.title')}</h2>
      <p className="mt-0.5 text-[12px] leading-[17px] text-neutral-600">{t('requests.outcome.help')}</p>
      <div className="mt-3 flex flex-col gap-2" role="group" aria-label={t('requests.outcome.title')}>
        {OUTCOMES.map((o) => {
          const on = value === o;
          return (
            <button
              key={o}
              type="button"
              aria-pressed={on}
              disabled={busy}
              onClick={() => void choose(o)}
              className={'dp-press flex min-h-12 items-center justify-between gap-3 rounded-dp-lg border px-4 text-left text-[15px] font-semibold transition-colors disabled:opacity-60 ' + FOCUS + ' ' + (on ? 'border-dp-action bg-dp-tint text-dp-action-dark' : 'border-dp-line bg-white text-neutral-900 hover:bg-dp-wash')}
            >
              <span>{label[o]}</span>
              {on && <Check className="h-5 w-5 shrink-0" strokeWidth={3} aria-hidden />}
            </button>
          );
        })}
      </div>
      <p className="mt-2 min-h-[17px] text-[12px] leading-[17px] text-neutral-600" role="status">{saved ? t('requests.outcome.saved') : value ? t('requests.outcome.tapToClear') : ''}</p>
      {error && <p role="alert" className="mt-1 rounded-xl bg-rose-50 px-3 py-2 text-[13px] leading-5 text-rose-800">{error}</p>}
    </section>
  );
}
