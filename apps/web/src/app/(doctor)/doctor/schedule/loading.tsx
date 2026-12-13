import { getT } from '@vytanexa/i18n/server';

export default async function Loading() {
  const t = await getT('doctorPortal');
  return (
    <main className="mx-auto w-full max-w-[480px] px-4 pb-8 pt-3 sm:px-5" aria-busy="true" aria-label={t('schedule.loading')}>
      <div className="h-8 w-40 animate-pulse rounded-lg bg-dp-tint motion-reduce:animate-none" />
      <div className="mt-4 grid grid-cols-7 gap-2">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-2xl bg-dp-tint motion-reduce:animate-none" />
        ))}
      </div>
      <div className="mt-5 space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-dp-tint motion-reduce:animate-none" />
        ))}
      </div>
    </main>
  );
}
