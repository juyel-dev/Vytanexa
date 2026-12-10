'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';

export function BackToUserModeButton() {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const busyRef = useRef(false);

  const returnToUserMode = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch('/api/account/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'user' }),
      });
      if (!response.ok) throw new Error('mode_switch_failed');
      router.replace('/');
      router.refresh();
    } catch {
      busyRef.current = false;
      setBusy(false);
      setFailed(true);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={() => void returnToUserMode()}
        disabled={busy}
        className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/30 bg-white px-6 text-[14px] font-semibold text-black transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black disabled:cursor-wait disabled:opacity-60"
      >
        {busy ? t('mode.returning') : t('mode.backToUser')}
      </button>
      {failed && <p role="alert" className="text-center text-[13px] text-white/80">{t('mode.returnFailed')}</p>}
    </div>
  );
}
