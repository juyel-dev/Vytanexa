'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeftRight, LayoutDashboard, MapPin, UserRound, type LucideIcon } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { isDoctorTabActive } from '@/lib/doctor-mode';

type Tab = { href: string; key: 'dashboard' | 'chambers' | 'profile' | 'patientApp'; icon: LucideIcon };

const TABS: Tab[] = [
  { href: '/doctor', key: 'dashboard', icon: LayoutDashboard },
  { href: '/doctor/chambers', key: 'chambers', icon: MapPin },
  { href: '/doctor/profile', key: 'profile', icon: UserRound },
  { href: '/', key: 'patientApp', icon: ArrowLeftRight },
];

/** Bottom navigation of the doctor console. Same look as the patient bar, different destinations. */
export function DoctorNav() {
  const pathname = usePathname();
  const t = useT('doctorPortal');

  return (
    <nav
      aria-label={t('nav.ariaLabel')}
      className="fixed bottom-0 left-1/2 z-navbar flex h-navbar w-full max-w-[480px] -translate-x-1/2 items-stretch border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(0,0,0,0.06)]"
    >
      {TABS.map(({ href, key, icon: Icon }) => {
        const active = key !== 'patientApp' && isDoctorTabActive(pathname, href);
        return (
          <Link
            key={key}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 transition-transform duration-100 active:scale-90 ${
              key === 'patientApp' ? 'border-l border-neutral-100' : ''
            }`}
          >
            <span className={`flex h-8 w-14 items-center justify-center rounded-full ${active ? 'bg-brand-50' : ''}`}>
              <Icon className={`h-6 w-6 ${active ? 'text-brand-600' : 'text-neutral-400'}`} aria-hidden />
            </span>
            <span className={`text-[11px] font-semibold ${active ? 'text-brand-600' : 'text-neutral-500'}`}>{t(`nav.${key}`)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
