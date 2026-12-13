'use client';

import { useT } from '@vytanexa/i18n/client';

export default function ScheduleError({ reset }: { error: Error; reset: () => void }) {
  const t = useT('doctorPortal');
  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col items-center gap-3 px-6 py-16 text-center">
      <h1 className="text-[20px] font-semibold text-dp-ink">{t('schedule.error.title')}</h1>
      <p className="text-[14px] leading-5 text-dp-body">{t('schedule.error.body')}</p>
      <button
        type="button"
        onClick={reset}
        className="mt-2 min-h-11 rounded-xl bg-dp-action px-5 text-[15px] font-semibold text-white transition-colors hover:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2"
      >
        {t('schedule.error.retry')}
      </button>
    </main>
  );
}
