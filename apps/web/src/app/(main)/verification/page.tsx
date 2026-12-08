import type { Metadata } from 'next';
import { TopBarSection } from '@/components/layout/TopBar';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctor');
  return { title: `${t('verification.metaTitle')} | Vytanexa` };
}

/**
 * Plain-language explanation of the ✓ and PRO marks (#204). Every sentence
 * here must stay true to what the product actually does: today the ✓ is a
 * manual listing review, not an automatic WBMC/NMC registry check.
 */
export default async function VerificationInfoPage() {
  const t = await getT('doctor');
  const sections = [
    { title: t('verification.checkTitle'), body: t('verification.checkBody') },
    { title: t('verification.registrationTitle'), body: t('verification.registrationBody') },
    { title: t('verification.proTitle'), body: t('verification.proBody') },
  ];
  return (
    <>
      <TopBarSection title={t('verification.metaTitle')} backHref="/" />
      <main className="mx-auto max-w-[640px] px-4 pb-10 pt-4">
        <h1 className="text-[20px] font-bold text-neutral-900">{t('verification.title')}</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-neutral-600">{t('verification.intro')}</p>
        {sections.map((s) => (
          <section key={s.title} className="mt-5 rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-[15px] font-semibold text-neutral-900">{s.title}</h2>
            <p className="mt-1.5 text-[14px] leading-relaxed text-neutral-700">{s.body}</p>
          </section>
        ))}
        <section className="mt-5 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
          <h2 className="text-[15px] font-semibold text-neutral-900">{t('verification.notTitle')}</h2>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[14px] leading-relaxed text-neutral-700">
            <li>{t('verification.not1')}</li>
            <li>{t('verification.not2')}</li>
          </ul>
        </section>
        <p className="mt-5 text-[13px] text-neutral-500">{t('verification.report')}</p>
      </main>
    </>
  );
}
