import Link from 'next/link';
import Image from 'next/image';
import { Search, Siren } from 'lucide-react';
import { getT } from '@vytanexa/i18n/server';
import { LocationChip } from '@/components/layout/LocationChip';

/**
 * Home "care desk": the first screen answers the three things people arrive with —
 * find care (search), where (location) and "this is urgent" (108 ambulance, one tap).
 */
export async function HomeHero() {
  const t = await getT('home.hero');
  return (
    <section className="relative overflow-hidden rounded-b-[28px] bg-brand-700 px-4 pb-5 pt-5 text-white">
      <Image
        src="/brand/vytanexa-symbol.svg"
        alt=""
        width={240}
        height={240}
        aria-hidden
        className="pointer-events-none absolute -right-14 -top-8 h-60 w-60 opacity-[0.09] brightness-0 invert"
      />
      <h1 className="relative max-w-[18ch] text-[26px] font-bold leading-[1.15] tracking-tight">{t('title')}</h1>

      <Link
        href="/search"
        className="relative mt-4 flex h-12 items-center gap-3 rounded-lg bg-white px-4 text-[15px] text-neutral-500 shadow-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-700"
      >
        <Search className="h-5 w-5 shrink-0 text-brand-600" aria-hidden />
        <span className="truncate">{t('searchHint')}</span>
      </Link>

      <div className="relative mt-3">
        <LocationChip tone="onDark" />
      </div>

      <a
        href="tel:108"
        className="relative mt-4 flex min-h-11 items-center gap-2.5 rounded-lg bg-emergency-600 px-3.5 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-emergency-600/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <Siren className="h-[18px] w-[18px] shrink-0" aria-hidden />
        {t('emergency')}
      </a>
    </section>
  );
}
