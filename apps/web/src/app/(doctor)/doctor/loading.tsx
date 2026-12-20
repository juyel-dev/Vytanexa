import { getT } from '@vytanexa/i18n/server';

/** Shown instantly while a doctor tab loads, so the bottom nav stays usable. */
export default async function Loading() {
  const t = await getT('doctorPortal');
  return (
    <main className="mx-auto w-full max-w-[480px] px-4 pb-8 pt-3 sm:px-5" aria-busy="true" aria-label={t('loading')}>
      <div className="h-8 w-40 animate-pulse rounded-lg bg-dp-tint motion-reduce:animate-none" />
      <div className="mt-4 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-dp-tint motion-reduce:animate-none" />
        ))}
      </div>
    </main>
  );
}
