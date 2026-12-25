import { getT } from '@vytanexa/i18n/server';

/** Doctor profile skeleton: mirrors the real profile/chambers layout without placeholder data. */
export default async function DoctorProfileLoading() {
  const t = await getT('doctorPortal');

  return (
    <main
      aria-busy="true"
      aria-describedby="doctor-profile-loading-status"
      className="mx-auto min-h-screen w-full max-w-[480px] bg-white pb-28"
    >
      <span id="doctor-profile-loading-status" role="status" className="sr-only">
        {t('loading')}
      </span>

      <div aria-hidden="true" className="h-14 border-b border-neutral-100 bg-white px-4">
        <div className="flex h-full items-center justify-between">
          <div className="h-8 w-8 animate-pulse rounded-full bg-neutral-100 motion-reduce:animate-none" />
          <div className="h-4 w-32 animate-pulse rounded bg-neutral-100 motion-reduce:animate-none" />
          <div className="h-8 w-8 animate-pulse rounded-full bg-neutral-100 motion-reduce:animate-none" />
        </div>
      </div>

      <section aria-hidden="true" className="flex flex-col items-center bg-brand-700 px-5 pb-6 pt-5">
        <div className="h-[72px] w-[72px] animate-pulse rounded-full border-4 border-white/20 bg-white/20 motion-reduce:animate-none" />
        <div className="mt-4 h-6 w-44 animate-pulse rounded bg-white/25 motion-reduce:animate-none" />
        <div className="mt-2 h-4 w-28 animate-pulse rounded bg-white/20 motion-reduce:animate-none" />
        <div className="mt-4 flex gap-2">
          <div className="h-7 w-20 animate-pulse rounded-full bg-white/20 motion-reduce:animate-none" />
          <div className="h-7 w-24 animate-pulse rounded-full bg-white/20 motion-reduce:animate-none" />
        </div>
      </section>

      <div aria-hidden="true" className="flex h-12 items-center gap-5 border-b border-neutral-100 px-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-4 flex-1 animate-pulse rounded bg-neutral-100 motion-reduce:animate-none" />
        ))}
      </div>

      <section aria-hidden="true" className="px-4 py-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="h-5 w-32 animate-pulse rounded bg-neutral-100 motion-reduce:animate-none" />
          <div className="h-10 w-10 animate-pulse rounded-xl bg-neutral-100 motion-reduce:animate-none" />
        </div>
        <div className="mb-4 flex gap-2 overflow-hidden">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-11 w-24 shrink-0 animate-pulse rounded-full bg-neutral-100 motion-reduce:animate-none" />
          ))}
        </div>
        <div className="mb-4 flex gap-2 overflow-hidden">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-[72px] w-[72px] shrink-0 animate-pulse rounded-2xl bg-neutral-100 motion-reduce:animate-none" />
          ))}
        </div>
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-[22px] border border-neutral-100 p-4">
              <div className="h-5 w-32 animate-pulse rounded bg-neutral-100 motion-reduce:animate-none" />
              <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-neutral-100 motion-reduce:animate-none" />
              <div className="mt-4 h-24 animate-pulse rounded-xl bg-neutral-100 motion-reduce:animate-none" />
              <div className="mt-4 flex gap-2">
                <div className="h-11 flex-1 animate-pulse rounded-xl bg-neutral-100 motion-reduce:animate-none" />
                <div className="h-11 flex-1 animate-pulse rounded-xl bg-neutral-100 motion-reduce:animate-none" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
