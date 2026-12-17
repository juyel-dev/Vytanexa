'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';
import { useEffect, useRef, useState } from 'react';
import {
  Ambulance,
  BarChart3,
  Bell,
  Bot,
  Camera,
  Check,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Droplet,
  FileText,
  Flag,
  FlaskConical,
  Home,
  Hospital,
  IdCard,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageSquare,
  MessagesSquare,
  Newspaper,
  Palette,
  PanelBottom,
  PanelLeft,
  PenLine,
  ScrollText,
  Settings,
  ShieldCheck,
  Star,
  Stethoscope,
  Tag,
  Thermometer,
  ToggleLeft,
  TrendingUp,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { NAV_GROUPS, ROLE_DEFAULTS } from '@/lib/nav-config';
import { ComingSoonTag, DisabledMenuItem, MENU_ITEM_CLASS, signOutAdmin, useMenuDismiss } from '@/components/layout/user-menu';
import type { AppRole } from '@/lib/supabase/auth-verify';

// Icon key (lib/nav-config.ts) → Lucide component. Emoji icons rendered
// at inconsistent sizes/widths across platforms and clashed with the
// rest of the app's iconography; Lucide keeps every glyph on the same
// 18px grid at any width.
const NAV_ICONS: Record<string, LucideIcon> = {
  layoutDashboard: LayoutDashboard,
  stethoscope: Stethoscope,
  idCard: IdCard,
  clipboardCheck: ClipboardCheck,
  camera: Camera,
  userPlus: UserPlus,
  hospital: Hospital,
  mapPin: MapPin,
  tag: Tag,
  droplet: Droplet,
  ambulance: Ambulance,
  star: Star,
  messageSquare: MessageSquare,
  penLine: PenLine,
  flag: Flag,
  newspaper: Newspaper,
  thermometer: Thermometer,
  flaskConical: FlaskConical,
  messagesSquare: MessagesSquare,
  barChart3: BarChart3,
  fileText: FileText,
  bell: Bell,
  inbox: Inbox,
  creditCard: CreditCard,
  megaphone: Megaphone,
  home: Home,
  palette: Palette,
  panelBottom: PanelBottom,
  toggleLeft: ToggleLeft,
  menu: Menu,
  trendingUp: TrendingUp,
  shieldCheck: ShieldCheck,
  bot: Bot,
  scrollText: ScrollText,
  settings: Settings,
};

/**
 * Sidebar display mode (footer mode-icon menu):
 * - expanded: 240px pinned open
 * - collapsed: 64px icon rail pinned
 * - hover: 64px rail that expands to a 240px overlay while hovered
 *   (content underneath doesn't shift), collapsing again on leave
 * Persisted in localStorage — a chrome preference of the admin app
 * itself (the separate admin-settings page will own it later).
 */
type SidebarMode = 'expanded' | 'collapsed' | 'hover';
const SIDEBAR_MODES: { key: SidebarMode; labelKey: string }[] = [
  { key: 'expanded', labelKey: 'nav.sidebarModeFull' },
  { key: 'collapsed', labelKey: 'nav.sidebarModeCollapsed' },
  { key: 'hover', labelKey: 'nav.sidebarModeHover' },
];
const EDGE_HOVER_DELAY_MS = 120;
const EDGE_LEAVE_DELAY_MS = 200;
const MODE_STORAGE_KEY = 'admin-sidebar-mode';

/**
 * Admin Sidebar — ADMIN-PANEL-SPEC.md § A01 "Layout Shell" + § A02
 * "Sidebar Navigation Map". 240px expanded, collapsible to 64px
 * icon-only mode for smaller laptop screens (desktop-first per A01).
 * Role-based item visibility: items with `roles` render only for
 * those roles — the UX-level half of defense in depth (the other half
 * is `requireRole()` on every server mutation route).
 *
 * Collapse state is local (`useState`) — deliberate: it's ephemeral
 * chrome state, and keeping it here avoids threading it through the
 * (server) layout as props.
 */
export function AdminSidebar({
  session,
  badgeCounts,
}: {
  session: { role: AppRole; name: string };
  // TODO.md Phase 9.4: live counts keyed by href, merged over
  // NAV_GROUPS' static badgeCount at render time — see
  // lib/moderation-counts.ts for why the static field alone could
  // never actually show anything.
  badgeCounts?: Record<string, number>;
}) {
  const t = useT();
  // NAV_GROUPS' labelKey is a plain `string` (lib/nav-config.ts is
  // deliberately i18n-library-agnostic — see that file's own doc comment
  // on why it's the single source of truth for both nav rendering and
  // role gating, and shouldn't import next-intl's types just for this).
  // Contained cast at this one dynamic-lookup call site, not a type
  // relaxation anywhere else — a real key typo in nav-config.ts still
  // shows up at runtime as next-intl's own missing-key fallback (§9 of
  // I18N-IMPLEMENTATION-SPEC.md), it's just not caught at compile time
  // for this specific config-driven case the way literal `t('nav.x')`
  // calls elsewhere in the app are.
  const tDynamic = (key: string) => t(key as Parameters<typeof t>[0]);
  const pathname = usePathname();
  const router = useRouter();

  // --- Sidebar mode (expanded / collapsed / hover) ---
  const [mode, setMode] = useState<SidebarMode>('expanded');
  const [hoverOpen, setHoverOpen] = useState(false);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const modeLoaded = useRef(false);

  // Load the persisted mode once after mount (client-only read avoids
  // SSR/hydration mismatch; a stored non-default mode applies a beat
  // after first paint).
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(MODE_STORAGE_KEY);
      if (stored === 'expanded' || stored === 'collapsed' || stored === 'hover') setMode(stored);
    } catch {}
    modeLoaded.current = true;
  }, []);

  useEffect(() => {
    if (!modeLoaded.current) return;
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {}
  }, [mode]);

  // Effective expansion: pinned open, or hover/focus overlay in hover mode.
  const panelExpanded = mode === 'expanded' || (mode === 'hover' && hoverOpen);
  // Layout width: only pinned-expanded takes flow space; hover mode
  // keeps the 64px rail in flow and overlays the wide panel.
  const railLayout = mode !== 'expanded';

  const clearTimers = () => {
    if (openTimer.current) clearTimeout(openTimer.current);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    openTimer.current = null;
    closeTimer.current = null;
  };
  useEffect(() => {
    if (mode !== 'hover') {
      clearTimers();
      setHoverOpen(false);
    }
  }, [mode]);
  useEffect(() => clearTimers, []);

  const scheduleOpen = () => {
    if (mode !== 'hover' || hoverOpen) return;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
    if (!openTimer.current) {
      openTimer.current = setTimeout(() => {
        openTimer.current = null;
        setHoverOpen(true);
      }, EDGE_HOVER_DELAY_MS);
    }
  };
  const scheduleClose = () => {
    if (mode !== 'hover' || menuOpen || modeMenuOpen) return;
    if (openTimer.current) clearTimeout(openTimer.current);
    openTimer.current = null;
    if (!closeTimer.current) {
      closeTimer.current = setTimeout(() => {
        closeTimer.current = null;
        setHoverOpen(false);
      }, EDGE_LEAVE_DELAY_MS);
    }
  };

  // Edge chevron: quick toggle between pinned states; in hover mode a
  // click pins the sidebar open (expanded).
  const toggle = () => setMode((m) => (m === 'expanded' ? 'collapsed' : 'expanded'));

  // Footer identity menu (role switch / settings / help / sign out).
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useMenuDismiss<HTMLDivElement>(menuOpen, () => setMenuOpen(false));
  // Sidebar-control menu (mode icon button beside the identity row).
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const modeMenuRef = useMenuDismiss<HTMLDivElement>(modeMenuOpen, () => setModeMenuOpen(false));
  useEffect(() => {
    setMenuOpen(false);
    setModeMenuOpen(false);
  }, [pathname]);

  // Role switching: an admin_user row carries ONE role today, so only
  // the current role is selectable; the rest render tagged Coming
  // soon until a multi-role/active-role model exists server-side
  // (ROLE_DEFAULTS keys are the canonical role list — importing the
  // APP_ROLES const from auth-verify.ts would pull its `server-only`
  // guard into this client component).
  const switchableRoles = Object.keys(ROLE_DEFAULTS) as AppRole[];
  const roleLabel = (r: AppRole) => r.replace('_', ' ');

  const visibleGroups = NAV_GROUPS
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => !i.roles || i.roles.includes(session.role)),
    }))
    .filter((g) => g.items.length > 0);

  // Avatar initials for the footer identity row (first letters of the
  // first two words of the display name; "?" for a blank name).
  const initials =
    session.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || '?';

  const focusRing =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1';

  return (
    <aside
      className={`sticky top-0 z-[300] flex h-dvh shrink-0 ${railLayout ? 'w-sidebar-collapsed' : 'w-sidebar-expanded'}`}
      aria-label={t('nav.sidebarAria')}
      onMouseEnter={scheduleOpen}
      onMouseLeave={scheduleClose}
      onFocus={scheduleOpen}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) scheduleClose();
      }}
    >
      {/* Panel: in-flow when pinned, 240px overlay when hover-expanded
          (absolute over the 64px rail — content underneath doesn't
          shift). Overflow stays visible so the edge chevron and
          footer menu can spill out; inner rows clip themselves. */}
      <div
        className={`absolute inset-y-0 left-0 flex flex-col border-r border-admin-border bg-white transition-[width] duration-200 ${
          panelExpanded ? 'w-sidebar-expanded shadow-[0_0_40px_rgba(16,24,40,0.18)]' : 'w-sidebar-collapsed'
        }`}
      >
        {/* Logo row */}
        <div className="flex h-14 items-center overflow-hidden border-b border-admin-border px-3">
          <div
            aria-hidden
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] bg-brand-600 text-sm font-bold text-white"
          >
            V
          </div>
          {/* TODO.md Phase 10: these used to be `{!collapsed && <span>...}`
              — conditionally mounting/unmounting DOM nodes on every
              toggle instead of a CSS transition. That's what was
              crashing with a React removeChild NotFoundError: a browser
              extension (visible in the reported console log —
              chext_loader.js is not part of this app's bundle) injects
              its own nodes into the page, and React's insert/remove
              churn on every collapse toggle collided with it. Using
              width+opacity CSS instead of add/remove means React never
              touches these nodes' presence in the DOM at all — the
              crash class is gone regardless of what extensions are
              installed, and the collapse is now an actual smooth
              transition instead of an abrupt pop. */}
          <span
            className={`ml-2.5 truncate text-admin-h2 font-semibold tracking-tight text-neutral-900 transition-[opacity,width] duration-200 ${
              panelExpanded ? 'w-auto opacity-100' : 'w-0 opacity-0'
            }`}
          >
            Vytanexa Admin
          </span>
        </div>

        {/* Edge toggle — rides the panel's right edge in every mode */}
        <button
          type="button"
          onClick={toggle}
          aria-expanded={panelExpanded}
          aria-controls="admin-sidebar-nav"
          aria-label={panelExpanded ? t('nav.collapseSidebar') : t('nav.expandSidebar')}
          title={panelExpanded ? t('nav.collapseSidebar') : t('nav.expandSidebar')}
          className={`absolute -right-3 top-[58px] z-10 flex h-[26px] w-[26px] items-center justify-center rounded-full border border-admin-border bg-white text-neutral-500 shadow-sm transition-colors hover:text-brand-700 ${focusRing}`}
        >
          <ChevronRight className={`h-3.5 w-3.5 transition-transform ${panelExpanded ? 'rotate-180' : ''}`} />
        </button>

        {/* Nav groups */}
        <nav id="admin-sidebar-nav" className="admin-nav-scroll flex-1 overflow-y-auto overflow-x-hidden py-3">
          {visibleGroups.map((group) => {
            // God-mode is deliberately set apart (nav-config.ts): a
            // divider above the group plus an emergency-toned label so
            // the highest-blast-radius screens feel different to reach.
            const isGodMode = group.labelKey === 'nav.godMode';
            return (
              <div
                key={group.labelKey}
                className={`px-2 ${isGodMode ? 'mt-3 border-t border-admin-border pt-2' : ''}`}
              >
                <p
                  className={`overflow-hidden whitespace-nowrap px-3 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] transition-[height,opacity] duration-200 ${
                    isGodMode ? 'text-emergency-600' : 'text-neutral-400'
                  } ${panelExpanded ? 'h-6 pb-1 opacity-100' : 'h-0 opacity-0'}`}
                >
                  {tDynamic(group.labelKey)}
                </p>
                <ul className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
                    const liveCount = badgeCounts?.[item.href] ?? item.badgeCount;
                    const label = tDynamic(item.labelKey);
                    const Icon = NAV_ICONS[item.icon] ?? LayoutDashboard;
                    const hasBadge = liveCount !== undefined && liveCount > 0;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          title={!panelExpanded ? label : undefined}
                          aria-label={!panelExpanded ? (hasBadge ? `${label} (${liveCount})` : label) : undefined}
                          className={`relative flex h-9 items-center overflow-hidden rounded-md text-admin-body transition-colors ${focusRing} ${
                            panelExpanded ? 'gap-2.5 px-3' : 'justify-center px-0'
                          } ${
                            isActive
                              ? 'bg-brand-50 font-semibold text-brand-700'
                              : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                          }`}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          {/* Active indicator bar */}
                          <span
                            aria-hidden
                            className={`absolute left-0 top-1/2 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-600 transition-all duration-200 ${
                              isActive ? 'h-4 opacity-100' : 'h-0 opacity-0'
                            }`}
                          />
                          <span className="relative shrink-0" aria-hidden>
                            <Icon
                              className={`h-[18px] w-[18px] ${isActive ? 'text-brand-600' : 'text-neutral-400'}`}
                              strokeWidth={isActive ? 2.2 : 1.8}
                            />
                            {/* Rail-mode badge: a dot on the icon so
                                counts stay visible icon-only. Always in
                                the DOM (scale transition, not mount) —
                                same anti-removeChild reasoning as the
                                logo label above. */}
                            <span
                              className={`absolute -right-1 -top-1 h-2 w-2 rounded-full bg-emergency-600 ring-2 ring-white transition-transform duration-200 ${
                                !panelExpanded && hasBadge ? 'scale-100' : 'scale-0'
                              }`}
                            />
                          </span>
                          <span
                            className={`flex min-w-0 flex-1 items-center transition-[opacity,width] duration-200 ${
                              panelExpanded ? 'w-auto opacity-100' : 'w-0 opacity-0'
                            }`}
                          >
                            <span className="truncate">{label}</span>
                            {hasBadge && (
                              <span className="ml-auto inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-emergency-600 px-1 text-[11px] font-bold text-white">
                                {liveCount > 99 ? '99+' : liveCount}
                              </span>
                            )}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Footer: identity button (tap → account menu) beside the
            sidebar-mode icon button (tap → Sidebar control menu).
            In rail modes they stack: avatar on top, mode icon below. */}
        <div className="border-t border-admin-border p-2">
          <div className={`flex ${panelExpanded ? 'flex-row items-center gap-1.5' : 'flex-col items-center gap-1'}`}>
          <div className={`relative ${panelExpanded ? 'min-w-0 flex-1' : 'w-auto'}`} ref={menuRef}>
            {menuOpen && (
              <div
                role="menu"
                aria-label={t('nav.switchRole')}
                className={`absolute bottom-full z-50 mb-2 overflow-hidden rounded-xl border border-admin-border bg-white py-1.5 shadow-lg ring-1 ring-black/5 ${
                  panelExpanded ? 'left-2 right-2' : 'left-2 w-[220px]'
                }`}
              >
                <p className="px-3.5 pb-1 pt-1.5 text-admin-small font-medium text-neutral-500">
                  {t('nav.switchRole')}
                </p>
                <div className="px-1.5">
                  {switchableRoles.map((r) =>
                    r === session.role ? (
                      <div
                        key={r}
                        role="menuitemradio"
                        aria-checked="true"
                        className="flex items-center rounded-md px-2.5 py-2 text-admin-body font-semibold capitalize text-neutral-900"
                      >
                        {roleLabel(r)}
                        <Check className="ml-auto h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                      </div>
                    ) : (
                      <div
                        key={r}
                        role="menuitem"
                        aria-disabled="true"
                        className="flex cursor-not-allowed items-center rounded-md px-2.5 py-2 text-admin-body capitalize text-neutral-700 opacity-60"
                      >
                        {roleLabel(r)}
                        <ComingSoonTag label={t('nav.comingSoon')} />
                      </div>
                    ),
                  )}
                </div>
                <div className="mt-1.5 border-t border-admin-border p-1.5">
                  {/* Admin-app-own settings page doesn't exist yet — tagged
                      Coming soon instead of linking to /settings, which
                      controls the user app (app_settings), a different
                      thing from this menu's account settings. */}
                  <DisabledMenuItem icon={Settings} label={t('nav.settings')} tag={t('nav.comingSoon')} />
                  <DisabledMenuItem icon={LifeBuoy} label={t('nav.help')} tag={t('nav.comingSoon')} />
                </div>
                <div className="border-t border-admin-border p-1.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void signOutAdmin(router)}
                    className={`${MENU_ITEM_CLASS} hover:bg-emergency-50 hover:text-emergency-600`}
                  >
                    <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden />
                    {t('nav.signOut')}
                  </button>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              title={!panelExpanded ? `${session.name} · ${roleLabel(session.role)}` : undefined}
              className={`flex w-full items-center rounded-md text-left transition-colors hover:bg-neutral-100 ${focusRing} ${
                panelExpanded ? 'gap-2.5 px-2 py-1.5' : 'justify-center px-0 py-1.5'
              }`}
            >
              <span
                aria-hidden
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[12px] font-bold text-white"
              >
                {initials}
              </span>
              <span
                className={`min-w-0 flex-1 overflow-hidden transition-[opacity,width] duration-200 ${
                  panelExpanded ? 'w-auto opacity-100' : 'w-0 opacity-0'
                }`}
              >
                <span className="block truncate text-admin-body font-medium leading-5 text-neutral-900">
                  {session.name}
                </span>
                <span className="block truncate text-admin-small capitalize leading-4 text-neutral-500">
                  {roleLabel(session.role)}
                </span>
              </span>
            </button>
          </div>

          <div className="relative shrink-0" ref={modeMenuRef}>
            {modeMenuOpen && (
              <div
                role="menu"
                aria-label={t('nav.sidebarControl')}
                className={`absolute bottom-full z-50 mb-2 w-[200px] overflow-hidden rounded-xl border border-admin-border bg-white shadow-lg ring-1 ring-black/5 ${
                  panelExpanded ? 'right-0' : 'left-0'
                }`}
              >
                <p className="border-b border-admin-border px-3.5 py-2.5 text-admin-body font-medium text-neutral-500">
                  {t('nav.sidebarControl')}
                </p>
                <div className="p-1.5">
                  {SIDEBAR_MODES.map(({ key, labelKey }) => {
                    const selected = mode === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="menuitemradio"
                        aria-checked={selected}
                        onClick={() => {
                          setMode(key);
                          setModeMenuOpen(false);
                        }}
                        className={`${MENU_ITEM_CLASS} hover:bg-neutral-100 ${
                          selected ? 'font-semibold text-neutral-900' : 'text-neutral-700'
                        }`}
                      >
                        <span aria-hidden className="flex h-4 w-4 shrink-0 items-center justify-center">
                          {selected && <span className="h-1.5 w-1.5 rounded-full bg-neutral-900" />}
                        </span>
                        {tDynamic(labelKey)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setModeMenuOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={modeMenuOpen}
              aria-label={t('nav.sidebarMode')}
              title={t('nav.sidebarControl')}
              className={`flex h-8 w-8 items-center justify-center rounded-md border border-admin-border bg-white text-neutral-600 shadow-sm transition-colors hover:text-brand-700 ${focusRing}`}
            >
              <PanelLeft className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden />
            </button>
          </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
