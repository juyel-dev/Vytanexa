'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';
import { Bell, Search } from 'lucide-react';
import { breadcrumbForPath } from '@/lib/breadcrumb';

/**
 * Admin TopBar — reconciled master plan A2 (amends D23):
 * breadcrumb-style page title (left), primary action button (right),
 * admin avatar + name/role (far right). 60px tall, desktop-first. No
 * repeated "Vytanexa" brand eyebrow in the breadcrumb (A2).
 *
 * Breadcrumb derives from the current route via the shared nav model
 * (`lib/breadcrumb.ts`, issue #255) instead of always showing Dashboard.
 * Search + bell are disabled placeholders with an explanatory tooltip
 * until real search binding / attention counts land — they must not look
 * functional while doing nothing.
 */
export function TopBar({
  session,
}: {
  session: { name: string; role: string };
}) {
  const t = useT();
  const tNav = useT('nav');
  const tCommon = useT('common');
  const pathname = usePathname();
  const crumbs = breadcrumbForPath(pathname ?? '/');
  // Same dynamic-key pattern as Sidebar: labelKeys come from nav-config,
  // a plain-string field, so the lookup needs the contained cast there too.
  const tDynamic = (key: string) => t(key as Parameters<typeof t>[0]);
  const initials = session.name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="flex h-[60px] items-center border-b border-admin-border bg-white px-6">
      <nav aria-label={tNav('breadcrumb')} className="text-admin-small text-neutral-500">
        <ol className="flex items-center gap-2">
          {crumbs.map((crumb, i) => {
            const isLast = i === crumbs.length - 1;
            const label = crumb.labelKey ? tDynamic(crumb.labelKey) : crumb.text;
            return (
              <li key={`${crumb.labelKey ?? crumb.text}-${i}`} className="flex items-center gap-2">
                {i > 0 && <span aria-hidden>›</span>}
                {crumb.href && !isLast ? (
                  <Link href={crumb.href} className="hover:text-neutral-800">
                    {label}
                  </Link>
                ) : (
                  <span
                    aria-current={isLast ? 'page' : undefined}
                    className={isLast ? 'font-medium text-neutral-800' : undefined}
                  >
                    {label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          disabled
          aria-disabled="true"
          title={tCommon('searchComingSoon')}
          className="flex h-9 cursor-not-allowed items-center gap-2 rounded-md border border-admin-border px-3 text-admin-body text-neutral-600 opacity-60"
        >
          <Search className="h-4 w-4" aria-hidden /> {tCommon('search')}
        </button>
        <button
          type="button"
          disabled
          aria-disabled="true"
          title={tCommon('notificationsComingSoon')}
          aria-label={tNav('notifications')}
          className="relative flex h-9 w-9 cursor-not-allowed items-center justify-center rounded-md border border-admin-border text-neutral-600 opacity-60"
        >
          <Bell className="h-4 w-4" aria-hidden />
        </button>
        <div
          className="ml-1 flex h-9 items-center gap-2 pl-1 pr-3"
          aria-label={session.name}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-admin-small font-semibold text-brand-700" aria-hidden>
            {initials}
          </span>
          <span className="flex flex-col">
            <span className="text-admin-small font-medium leading-4 text-neutral-800">{session.name}</span>
            <span className="text-[11px] leading-4 text-neutral-500">{session.role}</span>
          </span>
        </div>
      </div>
    </header>
  );
}
