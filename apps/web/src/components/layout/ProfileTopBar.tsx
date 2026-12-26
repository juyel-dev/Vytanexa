'use client';

import Link from 'next/link';
import { ChevronLeft, MoreVertical, Share2 } from 'lucide-react';
import { useScrolled } from '@/hooks/useScrolled';

/**
 * Scroll-reactive top bar for detail pages (S02 Variant C): transparent over the
 * hero image/gradient at the top, turning solid white (with title) once the user
 * scrolls, so page content never shows through behind the floating buttons.
 */
export function ProfileTopBar({
  backHref,
  backLabel,
  title,
  onShare,
  shareLabel,
  onMore,
  moreLabel,
  variant = 'default',
}: {
  backHref: string;
  backLabel?: string;
  title: string;
  onShare: () => void;
  shareLabel?: string;
  onMore: () => void;
  moreLabel?: string;
  variant?: 'default' | 'doctor-hero';
}) {
  const solid = useScrolled(120);
  const btn = `flex shrink-0 items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${variant === 'doctor-hero' ? 'h-11 w-11 rounded-[14px]' : 'h-11 w-11 rounded-full'} ${
    variant === 'doctor-hero'
      ? solid
        ? 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 focus-visible:ring-brand-600 focus-visible:ring-offset-white'
        : 'bg-[#1D469C] text-white hover:bg-[#2855AE] focus-visible:ring-white focus-visible:ring-offset-[#0A328A]'
      : solid
        ? 'rounded-full text-neutral-700 hover:bg-neutral-100 focus-visible:ring-brand-600'
        : 'rounded-full bg-black/25 text-white focus-visible:ring-white'
  }`;

  return (
    <div
      className={`sticky top-0 z-topbar flex justify-between gap-2 transition-colors ${variant === 'doctor-hero' ? 'h-16 items-start px-5 pt-5 min-[560px]:px-7' : 'h-topbar items-center px-2'} ${
        solid
          ? 'border-b border-neutral-100 bg-white shadow-sm'
          : variant === 'doctor-hero' ? 'bg-transparent' : 'bg-gradient-to-b from-black/40 to-transparent'
      }`}
    >
      <Link href={backHref} aria-label={backLabel} className={btn}>
        <ChevronLeft className="h-5 w-5" />
      </Link>
      <p
        aria-hidden={!solid}
        className={`min-w-0 flex-1 self-center truncate text-center text-[15px] font-semibold text-neutral-900 transition-opacity ${
          solid ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {title}
      </p>
      <div className={variant === 'doctor-hero' ? 'flex gap-[10px]' : 'flex gap-2'}>
        <button type="button" onClick={onShare} aria-label={shareLabel} className={btn}>
          <Share2 className={variant === 'doctor-hero' ? 'h-5 w-5' : 'h-4 w-4'} />
        </button>
        <button type="button" onClick={onMore} aria-label={moreLabel} className={btn}>
          <MoreVertical className={variant === 'doctor-hero' ? 'h-5 w-5' : 'h-4 w-4'} />
        </button>
      </div>
    </div>
  );
}
