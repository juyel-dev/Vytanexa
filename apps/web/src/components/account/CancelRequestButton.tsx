'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';

export function CancelRequestButton({ leadId }: { leadId: string }) {
  const t = useT('account');
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const cancel = async () => {
    setBusy(true);
    setFailed(false);
    const res = await fetch('/api/leads/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lead_id: leadId }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) setFailed(true);
    if (res?.ok || res?.status === 409) router.refresh();
  };

  return (
    <div className="mt-3">
      {confirming ? (
        <div className="flex gap-2">
          <button type="button" onClick={cancel} disabled={busy} className="h-11 rounded-md bg-emergency-600 px-4 text-[13px] font-semibold text-white disabled:opacity-40">
            {t('history.confirmCancel')}
          </button>
          <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="h-11 rounded-md border border-neutral-200 px-4 text-[13px] text-neutral-700">
            {t('history.keepRequest')}
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="h-11 text-[13px] font-semibold text-emergency-600">
          {t('history.cancelRequest')}
        </button>
      )}
      {failed && <p role="alert" className="mt-1 text-[12px] text-emergency-600">{t('history.cancelFailed')}</p>}
    </div>
  );
}
