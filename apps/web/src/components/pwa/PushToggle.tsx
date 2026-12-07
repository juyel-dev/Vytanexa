'use client';

import { Bell } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { usePushNotifications } from '@/lib/use-push';

/**
 * Turn Web Push alerts on/off for this device. `compact` hides the
 * description (used inside the Settings list); the full card is shown on
 * the notifications page. Renders nothing while detecting or when the
 * deployment has no VAPID key (nothing the user can do about it).
 */
export function PushToggle({ compact = false }: { compact?: boolean }) {
  const t = useT('pwa.push');
  const { state, error, enable, disable } = usePushNotifications();

  if (state === 'loading' || state === 'unconfigured') return null;

  const message =
    state === 'unsupported'
      ? t('unsupported')
      : state === 'needs-install'
        ? t('iosNeedsInstall')
        : state === 'blocked'
          ? t('blocked')
          : error
            ? t('error')
            : null;

  const actionable = state === 'off' || state === 'on' || state === 'working';

  return (
    <div className="mt-3 rounded-2xl border border-neutral-200/80 bg-white p-4 first:mt-0">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <Bell className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-neutral-900">{t('title')}</p>
          {!compact && <p className="mt-0.5 text-[13px] leading-5 text-neutral-500">{t('desc')}</p>}
          {(state === 'on' || state === 'off') && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[12px] font-medium text-neutral-600">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${state === 'on' ? 'bg-life-600' : 'bg-neutral-300'}`}
              />
              {state === 'on' ? t('enabled') : t('disabled')}
            </p>
          )}
          {message && (
            <p role="status" className="mt-1.5 text-[12px] leading-5 text-neutral-500">
              {message}
            </p>
          )}
        </div>
      </div>
      {actionable && (
        <button
          type="button"
          disabled={state === 'working'}
          onClick={state === 'on' ? disable : enable}
          className={`mt-3 min-h-[44px] w-full rounded-xl px-4 text-[14px] font-semibold disabled:opacity-50 ${
            state === 'on'
              ? 'border border-neutral-200 text-neutral-700 active:bg-neutral-50'
              : 'bg-brand-600 text-white active:bg-brand-700'
          }`}
        >
          {state === 'on' ? t('disable') : t('enable')}
        </button>
      )}
    </div>
  );
}
