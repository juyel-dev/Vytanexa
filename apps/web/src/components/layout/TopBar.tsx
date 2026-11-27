'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Search, Bell, ChevronLeft } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { useLogoUrl } from './LogoContext';
import { AccountButton } from './AccountButton';

/**
 * Top App Bar — VYTANEXA-BLUEPRINT.md § S02 § 2.2
 * Only Variant A (Home) and Variant B (List/Section) implemented in
 * this pass — Variant C (scroll-reactive detail), D (search input),
 * and E (modal/sheet) get built alongside the screens that need them
 * (S07 Doctor Profile, S05 Search) rather than speculatively now.
 */

export function TopBarHome() {
  const logoUrl = useLogoUrl();
  const t = useT();
  return (
    <header className="sticky top-0 z-topbar flex h-topbar items-center justify-between border-b border-neutral-100 bg-white px-4 shadow-sm">
      <div className="flex items-center gap-2">
        {logoUrl ? (
          <Image src={logoUrl} alt="Vytanexa" width={28} height={28} className="h-7 w-7 rounded-md object-contain" />
        ) : (
          <Image
            src="/brand/vytanexa-symbol.svg"
            alt="Vytanexa"
            width={28}
            height={28}
            className="h-7 w-7 object-contain"
          />
        )}
        <span className="font-sans text-lg font-bold text-brand-600">Vytanexa</span>
      </div>
      <div className="flex items-center">
        <Link
          href="/search"
          aria-label={t('nav.search')}
          className="flex h-11 w-11 items-center justify-center text-neutral-600"
        >
          <Search className="h-6 w-6" />
        </Link>
        <Link
          href="/notifications"
          aria-label={t('common.notifications')}
          className="relative flex h-11 w-11 items-center justify-center text-neutral-600"
        >
          <Bell className="h-6 w-6" />
          {/* Unread badge wires up once the notifications table has
              real read-state tracking (S20) — intentionally omitted
              for now rather than faked. */}
        </Link>
        <AccountButton />
      </div>
    </header>
  );
}

export function TopBarSection({
  title,
  backHref = '/',
}: {
  title: string;
  backHref?: string;
}) {
  const t = useT();
  return (
    <header className="sticky top-0 z-topbar flex h-topbar items-center border-b border-neutral-100 bg-white px-2 shadow-sm">
      <Link
        href={backHref}
        aria-label={t('common.goBack')}
        className="flex h-11 w-11 items-center justify-center text-neutral-700"
      >
        <ChevronLeft className="h-6 w-6" />
      </Link>
      <h1 className="flex-1 text-center font-sans text-[17px] font-semibold text-neutral-900">
        {title}
      </h1>
      {/* Right-side spacer keeps the title visually centered against
          the fixed-width back button on the left */}
      <div className="h-11 w-11" />
    </header>
  );
}
