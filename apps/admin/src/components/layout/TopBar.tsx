'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';
import { Bell, FlaskConical, LogOut, ScrollText, Search, UserRound } from 'lucide-react';
import { ComingSoonTag, DisabledMenuItem, MENU_ITEM_CLASS, signOutAdmin, useMenuDismiss } from '@/components/layout/user-menu';

/**
 * Admin TopBar — ADMIN-PANEL-SPEC.md § A01 "Layout Shell":
 * breadcrumb-style page title (left), primary action button (right),
 * admin avatar (far right). 64px tall, desktop-first.
 *
 * The avatar opens the account menu (name/email header, placeholder
 * entries tagged "Coming soon" until their screens exist, theme
 * section, sign out). The full name/role identity lives in the
 * Sidebar footer — the TopBar keeps just the initials circle so the
 * account is recognizable without duplicating the identity block.
 * Search + bell remain honest placeholders for now — real search
 * binding and the badge count wiring (A03 attention counts) are
 * separate screens' scope.
 */
export function TopBar({
  session,
}: {
  session: { name: string; role: string; email?: string };
}) {
  const tNav = useT('nav');
  const tCommon = useT('common');
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useMenuDismiss<HTMLDivElement>(menuOpen, () => setMenuOpen(false));
  useEffect(() => setMenuOpen(false), [pathname]);

  const initials = session.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || '?';

  const comingSoon = tNav('comingSoon');
  const roleLabel = session.role.replace('_', ' ');

  return (
    <header className="flex h-14 items-center border-b border-admin-border bg-white px-6">
      <div className="flex items-center gap-2 text-admin-small text-neutral-500">
        <span>Vytanexa</span>
        <span aria-hidden>›</span>
        <span className="font-medium text-neutral-800">{tNav('dashboardHome')}</span>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          className="flex h-9 items-center gap-2 rounded-md border border-admin-border px-3 text-admin-body text-neutral-600 hover:bg-neutral-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          <Search className="h-4 w-4" /> {tCommon('search')}
        </button>
        <button
          type="button"
          className="relative flex h-9 w-9 items-center justify-center rounded-md border border-admin-border text-neutral-600 hover:bg-neutral-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          aria-label={tNav('notifications')}
        >
          <Bell className="h-4 w-4" />
        </button>

        {/* Account avatar + menu */}
        <div className="relative ml-1" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={session.name}
            title={session.name}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-admin-small font-bold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1"
          >
            <span aria-hidden>{initials}</span>
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-label={session.name}
              className="absolute right-0 top-full z-50 mt-2 w-[280px] overflow-hidden rounded-xl border border-admin-border bg-white py-1.5 shadow-lg ring-1 ring-black/5"
            >
              {/* Header: name + email (role when no email is known) */}
              <div className="border-b border-admin-border px-3.5 py-2.5">
                <p className="truncate text-admin-body font-semibold leading-5 text-neutral-900">{session.name}</p>
                <p className={`truncate text-admin-small leading-4 text-neutral-500 ${session.email ? '' : 'capitalize'}`}>
                  {session.email ?? roleLabel}
                </p>
              </div>

              <div className="p-1.5">
                <DisabledMenuItem icon={UserRound} label={tNav('account')} tag={comingSoon} />
                <DisabledMenuItem icon={FlaskConical} label={tNav('featurePreviews')} tag={comingSoon} />
                <DisabledMenuItem icon={ScrollText} label={tNav('changelog')} tag={comingSoon} />
              </div>

              {/* Theme — the panel is light-only today (dark mode is
                  roadmap, ADMIN-PANEL-SPEC §A01), so the whole section
                  is tagged Coming soon rather than pretending the
                  System/Dark/Light choice does anything. */}
              <div className="border-t border-admin-border p-1.5 pt-2">
                <p className="flex items-center px-2.5 pb-1 text-admin-small font-medium text-neutral-500">
                  {tNav('themeMode')}
                  <ComingSoonTag label={comingSoon} />
                </p>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  role="menuitemradio"
                  aria-checked="true"
                  className={`${MENU_ITEM_CLASS} cursor-not-allowed opacity-60`}
                >
                  <span aria-hidden className="flex h-4 w-4 shrink-0 items-center justify-center">
                    <span className="h-1.5 w-1.5 rounded-full bg-neutral-800" />
                  </span>
                  {tNav('system')}
                </button>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  role="menuitemradio"
                  aria-checked="false"
                  className={`${MENU_ITEM_CLASS} cursor-not-allowed opacity-60 hover:bg-transparent`}
                >
                  <span aria-hidden className="h-4 w-4 shrink-0" />
                  {tNav('themeDark')}
                </button>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  role="menuitemradio"
                  aria-checked="false"
                  className={`${MENU_ITEM_CLASS} cursor-not-allowed opacity-60 hover:bg-transparent`}
                >
                  <span aria-hidden className="h-4 w-4 shrink-0" />
                  {tNav('themeLight')}
                </button>
              </div>

              <div className="border-t border-admin-border p-1.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void signOutAdmin(router)}
                  className={`${MENU_ITEM_CLASS} hover:bg-emergency-50 hover:text-emergency-600`}
                >
                  <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden />
                  {tNav('signOut')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
