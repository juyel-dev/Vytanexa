'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, House, MessageSquareText, UserRound, type LucideIcon } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { isDoctorTabActive } from '@/lib/doctor-mode';

type Tab = { href: string; key: 'home' | 'requests' | 'chambers' | 'profile'; icon: LucideIcon };

const TABS: Tab[] = [
  { href: '/doctor', key: 'home', icon: House },
  { href: '/doctor/requests', key: 'requests', icon: MessageSquareText },
  { href: '/doctor/chambers', key: 'chambers', icon: Building2 },
  { href: '/doctor/profile', key: 'profile', icon: UserRound },
];

/** Four-tab bottom navigation for the doctor console. */
export function DoctorNav() {
  const pathname = usePathname();
  const t = useT('doctorPortal');

  // Focused editing screens have their own sticky save bar, so the tab bar steps aside.
  if (pathname.startsWith('/doctor/profile/edit')) return null;

  return (
    <nav
      aria-label={t('nav.ariaLabel')}
      className="fixed bottom-0 left-1/2 z-navbar flex h-navbar w-full max-w-[480px] -translate-x-1/2 items-stretch border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(0,0,0,0.06)]"
    >
      {TABS.map(({ href, key, icon: Icon }) => {
        const active = isDoctorTabActive(pathname, href);
        const label =
          key === 'home' ? t('nav.home') :
          key === 'requests' ? t('nav.requests') :
          key === 'chambers' ? t('nav.chambers') :
          t('nav.profile');
        return (
          <Link
            key={key}
            href={href}
            aria-current={active ? 'page' : undefined}
            className="flex flex-1 flex-col items-center justify-center gap-0.5 pt-1 transition-transform duration-100 active:scale-90"
          >
            <Icon className={'h-7 w-7 ' + (active ? 'text-dp-action' : 'text-dp-muted')} strokeWidth={active ? 2.4 : 1.8} aria-hidden />
            <span className={'text-[13px] ' + (active ? 'font-semibold text-dp-action' : 'text-dp-muted')}>{label}</span>
            <span aria-hidden className={'mt-0.5 h-[3px] w-14 rounded-full ' + (active ? 'bg-dp-action' : 'bg-transparent')} />
          </Link>
        );
      })}
    </nav>
  );
}
