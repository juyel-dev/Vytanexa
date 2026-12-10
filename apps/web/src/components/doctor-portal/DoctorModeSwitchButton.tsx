'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, RefreshCw, Stethoscope } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { UserAvatar } from '@/components/shared/UserAvatar';

type Props =
  | { variant: 'sheet' }
  | { variant: 'avatar'; photoUrl: string | null; name: string | null };

/** Shared entry point for the User → Doctor mode switch. */
export function DoctorModeSwitchButton(props: Props) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [switching, setSwitching] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef<number | null>(null);
  const switchingRef = useRef(false);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const startSwitch = () => {
    if (switchingRef.current) return;
    switchingRef.current = true;
    setSwitching(true);
    setFailed(false);

    // The visible rotation is deliberately two seconds before navigation.
    timer.current = window.setTimeout(async () => {
      timer.current = null;
      try {
        const response = await fetch('/api/account/mode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'doctor' }),
        });
        if (!response.ok) throw new Error('mode_switch_failed');
        router.replace('/doctor-mode');
        router.refresh();
      } catch {
        switchingRef.current = false;
        setSwitching(false);
        setFailed(true);
      }
    }, 2000);
  };

  const sheetIcon = switching ? (
    <RefreshCw
      aria-hidden="true"
      className="h-[18px] w-[18px] animate-spin"
      style={{ animationDuration: '2s', animationIterationCount: 1 }}
    />
  ) : (
    <Stethoscope aria-hidden="true" className="h-[18px] w-[18px]" />
  );

  return (
    <div className={props.variant === 'sheet' ? 'w-full' : 'flex shrink-0 flex-col items-center'}>
      {props.variant === 'sheet' ? (
        <button
          type="button"
          disabled={switching}
          onClick={startSwitch}
          className="flex min-h-[56px] w-full items-center gap-3.5 px-4 py-2.5 text-left transition-colors hover:bg-neutral-50 active:bg-neutral-100 focus-visible:outline-offset-[-2px] disabled:cursor-wait disabled:opacity-70"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            {sheetIcon}
          </span>
          <span className="min-w-0 flex-1 text-[15px] font-medium text-neutral-900">
            {switching ? t('mode.switching') : t('mode.switchDoctor')}
          </span>
          {!switching && <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />}
        </button>
      ) : (
        <button
          type="button"
          aria-label={t('mode.switchDoctor')}
          title={t('mode.switchDoctor')}
          disabled={switching}
          onClick={startSwitch}
          className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
        >
          <UserAvatar
            src={props.photoUrl}
            name={props.name}
            className="relative z-[1] h-[27px] w-[27px] border-2 border-white text-[10px] shadow-sm"
          />
          <RefreshCw
            aria-hidden="true"
            className={switching ? 'absolute inset-0 h-12 w-12 animate-spin text-brand-600' : 'absolute inset-0 h-12 w-12 text-neutral-500'}
            strokeWidth={1.65}
            style={switching ? { animationDuration: '2s', animationIterationCount: 1 } : undefined}
          />
        </button>
      )}
      {failed && (
        <p role="alert" className={props.variant === 'sheet' ? 'px-4 pb-3 text-xs leading-5 text-emergency-700' : 'mt-1 max-w-32 text-center text-[10px] leading-4 text-emergency-700'}>
          {t('mode.switchFailed')}
        </p>
      )}
    </div>
  );
}
