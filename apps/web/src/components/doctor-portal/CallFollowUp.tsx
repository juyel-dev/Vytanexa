'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';
import { clearPendingCall, readPendingCall, type PendingCall } from '@/lib/doctor-requests';
import { updateLeadStatus } from '@/lib/doctor-requests-client';

type Props = { requests: { id: string; name: string; status: string }[] };

/**
 * After the doctor taps Call and returns to the app, ask how it went and update the request.
 * Remembered on this device only; it never blocks anything if storage is unavailable.
 */
export function CallFollowUp({ requests }: Props) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [pending, setPending] = useState<PendingCall | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(() => setPending(readPendingCall()), []);

  useEffect(() => {
    refresh();
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  const request = pending ? requests.find((item) => item.id === pending.id) : undefined;
  if (!pending || !request || request.status !== 'new') return null;

  const dismiss = () => {
    clearPendingCall();
    setPending(null);
    setFailed(false);
  };

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    const ok = await updateLeadStatus(request.id, 'contacted');
    setBusy(false);
    if (!ok) {
      setFailed(true);
      return;
    }
    dismiss();
    router.refresh();
  };

  return (
    <section aria-live="polite" className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
      <p className="text-[14px] font-semibold leading-5 text-amber-950">{t('requests.followUpTitle', { name: request.name })}</p>
      <p className="mt-1 text-[12px] leading-[17px] text-amber-950">{t('requests.followUpBody')}</p>
      {failed && <p role="alert" className="mt-2 text-[12px] font-semibold text-emergency-700">{t('requests.updateFailed')}</p>}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => void confirm()}
          disabled={busy}
          className="min-h-11 flex-1 rounded-xl bg-dp-action px-3 text-[14px] font-semibold text-white transition-colors hover:bg-dp-action-dark disabled:cursor-wait disabled:opacity-50"
        >
          {busy ? t('requests.updating') : t('requests.followUpYes')}
        </button>
        <button
          type="button"
          onClick={dismiss}
          disabled={busy}
          className="min-h-11 flex-1 rounded-xl border border-amber-600 bg-white px-3 text-[14px] font-semibold text-amber-950 disabled:opacity-50"
        >
          {t('requests.followUpNo')}
        </button>
      </div>
    </section>
  );
}
