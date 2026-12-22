'use client';

/**
 * AdminShell — workspace shell (#317 split steps b+c, master plan A12).
 *
 * Layout: 64px primary rail (six work areas) + contextual second panel
 * (active area's groups) + slim topbar (breadcrumb header, disabled
 * search placeholder, account menu) + optional right inspector.
 *
 * Deliberately NOT here yet (later split PRs): command palette +
 * attention bell (d), Doctors inspector consumers (e). The inspector
 * context/provider is kept here so (e) only adds consumers.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';
import {
  Activity,
  Ambulance,
  BadgeCheck,
  Bell,
  Bot,
  BriefcaseBusiness,
  Building2,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Circle,
  CreditCard,
  Droplet,
  FileEdit,
  FileText,
  Files,
  Flag,
  FlagTriangleRight,
  FlaskConical,
  HeartPulse,
  Home,
  Hospital,
  Image,
  Inbox,
  LayoutDashboard,
  ListPlus,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  MessagesSquare,
  Newspaper,
  Palette,
  PanelBottom,
  PanelLeft,
  PanelsTopLeft,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Stethoscope,
  Tag,
  Users,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import {
  ADMIN_AREAS,
  canSeeNavItem,
  getActiveAdminArea,
  type AdminArea,
} from '@/lib/nav-config';
import { breadcrumbForPath } from '@/lib/breadcrumb';
import type { AppRole } from '@/lib/supabase/auth-verify';
import { ComingSoonTag, DisabledMenuItem, signOutAdmin, useMenuDismiss } from './user-menu';
import styles from './AdminShell.module.css';

type SessionView = {
  name: string;
  role: AppRole;
};

type BadgeCounts = Record<string, number | null>;

type InspectorContextValue = {
  openInspector: (title: string, content: ReactNode) => void;
  closeInspector: () => void;
};

const InspectorContext = createContext<InspectorContextValue | null>(null);

export function useAdminInspector() {
  const value = useContext(InspectorContext);
  if (!value) throw new Error('useAdminInspector must be used inside AdminShell');
  return value;
}

const ICONS: Record<string, LucideIcon> = {
  'layout-dashboard': LayoutDashboard,
  house: Home,
  stethoscope: Stethoscope,
  'shield-check': ShieldCheck,
  files: Files,
  'briefcase-business': BriefcaseBusiness,
  'sliders-horizontal': SlidersHorizontal,
  'user-round': UserRound,
  'badge-check': BadgeCheck,
  'file-pen-line': FileEdit,
  images: Image,
  'list-plus': ListPlus,
  hospital: Hospital,
  'building-2': Building2,
  'map-pin': MapPin,
  tags: Tag,
  droplet: Droplet,
  ambulance: Ambulance,
  star: Star,
  'message-circle-question': MessageCircle,
  'messages-square': MessagesSquare,
  flag: Flag,
  'flag-triangle-right': FlagTriangleRight,
  newspaper: Newspaper,
  'heart-pulse': HeartPulse,
  'test-tube': FlaskConical,
  'chart-no-axes-column': BarChart3,
  'panels-top-left': PanelsTopLeft,
  'bell-ring': Bell,
  inbox: Inbox,
  'credit-card': CreditCard,
  megaphone: Megaphone,
  'chart-no-axes-combined': Activity,
  'scroll-text': FileText,
  'users-round': Users,
  bot: Bot,
  settings: Settings,
  palette: Palette,
  'panel-bottom': PanelBottom,
  menu: Menu,
};

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ');
}

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const Component = ICONS[name] ?? Circle;
  return <Component size={size} strokeWidth={1.8} aria-hidden="true" />;
}

function roleLabel(role: AppRole): string {
  const labels: Record<AppRole, string> = {
    super_admin: 'সুপার অ্যাডমিন',
    admin: 'অ্যাডমিন',
    moderator: 'মডারেটর',
    editor: 'এডিটর',
  };
  return labels[role];
}

function roleInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('')
      .toUpperCase() || 'A'
  );
}

function getVisibleGroups(area: AdminArea, role: AppRole) {
  return area.groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canSeeNavItem(role, item)),
    }))
    .filter((group) => group.items.length > 0);
}

function pathMatches(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/');
}

export function AdminShell({
  session,
  badgeCounts,
  children,
}: {
  session: SessionView;
  badgeCounts: BadgeCounts;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const toast = useToast();
  const translate = useT();
  const t = (key: string) => translate(key as Parameters<typeof translate>[0]);

  const activeArea = getActiveAdminArea(pathname);
  const visibleGroups = useMemo(
    () => getVisibleGroups(activeArea, session.role),
    [activeArea, session.role]
  );
  const visibleAreas = useMemo(
    () =>
      ADMIN_AREAS.filter((area) =>
        area.groups.some((group) =>
          group.items.some((item) => canSeeNavItem(session.role, item))
        )
      ),
    [session.role]
  );

  // Rail notice dot for Moderation: shown when any moderation badge is
  // pending or unavailable. Badge keys not present in badgeCounts yet
  // (doctor queues, leads — full attention counts land in step d) are
  // ignored rather than shown as permanently unavailable.
  const moderationNotice = useMemo(() => {
    const area = ADMIN_AREAS.find((a) => a.id === 'moderation');
    if (!area) return false;
    return area.groups
      .flatMap((g) => g.items)
      .filter((item) => item.badgeKey && canSeeNavItem(session.role, item))
      .some((item) => {
        const count = badgeCounts[item.badgeKey as string];
        return count === null || (typeof count === 'number' && count > 0);
      });
  }, [badgeCounts, session.role]);

  const [contextCollapsed, setContextCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navQuery, setNavQuery] = useState('');
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());
  const [accountOpen, setAccountOpen] = useState(false);
  const [inspector, setInspector] = useState<{ title: string; content: ReactNode } | null>(null);
  const accountRef = useMenuDismiss<HTMLDivElement>(accountOpen, () => setAccountOpen(false));

  const openInspector = useCallback((title: string, content: ReactNode) => {
    setInspector({ title, content });
  }, []);
  const closeInspector = useCallback(() => setInspector(null), []);

  useEffect(() => {
    const activeGroupIds = activeArea.groups
      .filter((group) => group.items.some((item) => pathMatches(pathname, item.href)))
      .map((group) => group.id);
    setOpenGroups((current) => new Set([...current, ...activeGroupIds]));
    setMobileNavOpen(false);
    setAccountOpen(false);
    setNavQuery('');
  }, [activeArea, pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
        setInspector(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleGroup = (id: string) => {
    setOpenGroups((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const signOut = async () => {
    const ok = await signOutAdmin(router);
    if (!ok) {
      setAccountOpen(false);
      toast.push('সাইন আউট করা যায়নি। আবার চেষ্টা করুন।', 'error');
    }
  };

  const visibleSearch = navQuery.trim().toLocaleLowerCase();
  const filteredGroups = visibleGroups
    .map((group) => {
      const groupMatches = !!visibleSearch && t(group.labelKey).toLocaleLowerCase().includes(visibleSearch);
      return {
        ...group,
        filteredItems: groupMatches
          ? group.items
          : group.items.filter(
              (item) => !visibleSearch || t(item.labelKey).toLocaleLowerCase().includes(visibleSearch)
            ),
      };
    })
    .filter((group) => group.filteredItems.length > 0);

  const crumbs = breadcrumbForPath(pathname);
  const initials = roleInitials(session.name);
  const comingSoon = t('nav.comingSoon');

  return (
    <InspectorContext.Provider value={{ openInspector, closeInspector }}>
      <div
        className={cx(
          styles.shell,
          contextCollapsed && styles.contextCollapsed,
          inspector && styles.hasInspector
        )}
      >
        <aside className={styles.rail} aria-label="প্রধান নেভিগেশন">
          <Link href="/" className={styles.brandMark} aria-label="Vytanexa ওভারভিউ" title="Vytanexa">
            <span>v</span>
            <i />
          </Link>
          <div className={styles.railDivider} />
          <nav className={styles.railNav} aria-label="কাজের বিভাগ">
            {visibleAreas.map((area) => {
              const isActive = activeArea.id === area.id;
              const AreaIcon = ICONS[area.icon] ?? Circle;
              return (
                <Link
                  key={area.id}
                  href={area.defaultHref}
                  className={cx(styles.railLink, isActive && styles.railLinkActive)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={t(area.labelKey)}
                  title={t(area.labelKey)}
                  onClick={() => setMobileNavOpen(false)}
                >
                  <AreaIcon size={19} strokeWidth={1.8} aria-hidden="true" />
                  <span className={styles.railTooltip}>{t(area.labelKey)}</span>
                  {area.id === 'moderation' && moderationNotice && <i className={styles.railNotice} />}
                </Link>
              );
            })}
          </nav>
          <div className={styles.railSpacer} />
        </aside>

        {mobileNavOpen && (
          <button
            className={styles.mobileVeil}
            onClick={() => setMobileNavOpen(false)}
            aria-label={t('nav.closeNavigation')}
          />
        )}

        <aside
          className={cx(styles.contextNav, mobileNavOpen && styles.contextNavOpen)}
          aria-label={t(activeArea.labelKey)}
        >
          <div className={styles.contextHeader}>
            <div className={styles.contextTitle}>
              <span>{t(activeArea.labelKey)}</span>
              <small>{t(activeArea.descriptionKey)}</small>
            </div>
            <button
              type="button"
              className={styles.iconButton}
              onClick={() => {
                if (window.matchMedia('(max-width: 1023px)').matches) setMobileNavOpen(false);
                else setContextCollapsed(true);
              }}
              aria-label={t('nav.collapseContext')}
              title={t('nav.collapseContext')}
            >
              <PanelLeft size={17} strokeWidth={1.8} />
            </button>
          </div>

          <label className={styles.navSearch}>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={navQuery}
              onChange={(event) => setNavQuery(event.target.value)}
              placeholder={t('nav.navigationSearch')}
              aria-label={t('nav.navigationSearch')}
            />
            {navQuery ? (
              <button type="button" onClick={() => setNavQuery('')} aria-label="খোঁজ মুছুন">
                <X size={14} />
              </button>
            ) : null}
          </label>

          <div className={styles.contextScroll}>
            {filteredGroups.length === 0 ? (
              <p className={styles.noNavResults}>{t('nav.navigationNoResults')}</p>
            ) : (
              filteredGroups.map((group) => {
                const isOpen = openGroups.has(group.id) || !!visibleSearch;
                return (
                  <section className={styles.navGroup} key={group.id}>
                    <button
                      type="button"
                      className={styles.groupTrigger}
                      onClick={() => toggleGroup(group.id)}
                      aria-expanded={isOpen}
                    >
                      <span>{t(group.labelKey)}</span>
                      <ChevronRight
                        className={isOpen ? styles.groupChevronOpen : styles.groupChevron}
                        size={15}
                      />
                    </button>
                    {isOpen && (
                      <div className={styles.groupItems}>
                        {group.filteredItems.map((item) => {
                          const active = pathMatches(pathname, item.href);
                          // Only keys the layout actually fetched can be
                          // pending/unavailable; unfetched keys (step d)
                          // render no badge at all.
                          const count =
                            item.badgeKey && item.badgeKey in badgeCounts
                              ? badgeCounts[item.badgeKey]
                              : undefined;
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              className={cx(styles.navItem, active && styles.navItemActive)}
                              aria-current={active ? 'page' : undefined}
                              title={t(item.labelKey)}
                              onClick={() => setMobileNavOpen(false)}
                            >
                              <Icon name={item.icon} size={16} />
                              <span>{t(item.labelKey)}</span>
                              {typeof count === 'number' && count > 0 && (
                                <b className={styles.navCount}>{count > 99 ? '99+' : count}</b>
                              )}
                              {count === null && item.badgeKey && (
                                <i className={styles.countUnavailable} title="কাউন্ট পাওয়া যায়নি" />
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })
            )}
          </div>
        </aside>

        <div className={styles.mainArea}>
          <header className={styles.topbar}>
            <div className={styles.breadcrumbs}>
              <button
                type="button"
                className={styles.mobileMenuButton}
                onClick={() => setMobileNavOpen(true)}
                aria-label={t('nav.openNavigation')}
              >
                <Menu size={19} />
              </button>
              <Link href="/" className={styles.mobileBrandMark} aria-label="Vytanexa">
                v
              </Link>
              <nav aria-label={t('nav.breadcrumb')}>
                <ol className={styles.crumbList}>
                  {crumbs.map((crumb, i) => {
                    const isLast = i === crumbs.length - 1;
                    const label = crumb.labelKey ? t(crumb.labelKey) : crumb.text;
                    return (
                      <li key={`${crumb.labelKey ?? crumb.text}-${i}`} className={styles.crumbItem}>
                        {i > 0 && <ChevronRight size={14} aria-hidden="true" />}
                        {crumb.href && !isLast ? (
                          <Link href={crumb.href} className={styles.crumbLink}>
                            {label}
                          </Link>
                        ) : (
                          <span aria-current={isLast ? 'page' : undefined}>{label}</span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </nav>
            </div>
            <div className={styles.topbarActions}>
              <button
                type="button"
                className={styles.searchButton}
                disabled
                aria-disabled="true"
                title={t('common.searchComingSoon')}
              >
                <Search size={16} aria-hidden="true" />
                <span>{t('common.search')}</span>
              </button>
              <div className={styles.popoverAnchor} ref={accountRef}>
                <button
                  type="button"
                  className={styles.accountButton}
                  onClick={() => setAccountOpen((value) => !value)}
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                  aria-label={t('nav.accountMenu')}
                >
                  <span className={styles.accountAvatar} aria-hidden="true">
                    {initials}
                  </span>
                  <span className={styles.accountCopy}>
                    <b>{session.name}</b>
                    <small>{roleLabel(session.role)}</small>
                  </span>
                  <ChevronDown size={14} aria-hidden="true" />
                </button>
                {accountOpen && (
                  <div className={cx(styles.popover, styles.accountPopover)} role="menu" aria-label={t('nav.accountMenu')}>
                    <div className={styles.accountPopoverHeader}>
                      <span className={styles.accountAvatarLarge} aria-hidden="true">
                        {initials}
                      </span>
                      <span>
                        <b>{session.name}</b>
                        <small>{roleLabel(session.role)}</small>
                      </span>
                    </div>

                    {session.role === 'super_admin' && (
                      <Link href="/settings" role="menuitem" className={styles.accountMenuItem} onClick={() => setAccountOpen(false)}>
                        <Settings size={15} aria-hidden="true" /> {t('nav.settings')}
                      </Link>
                    )}

                    <DisabledMenuItem icon={UserRound} label={t('nav.account')} tag={comingSoon} />
                    <DisabledMenuItem icon={FlaskConical} label={t('nav.featurePreviews')} tag={comingSoon} />
                    <DisabledMenuItem icon={ScrollText} label={t('nav.changelog')} tag={comingSoon} />

                    <div className={styles.accountSection}>
                      <p className={styles.accountSectionTitle}>
                        {t('nav.themeMode')}
                        <ComingSoonTag label={comingSoon} />
                      </p>
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        role="menuitemradio"
                        aria-checked="true"
                        className={`${styles.accountMenuItem} ${styles.menuItemDisabled}`}
                      >
                        <span className={styles.themeDotActive} aria-hidden="true" />
                        {t('nav.system')}
                      </button>
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        role="menuitemradio"
                        aria-checked="false"
                        className={`${styles.accountMenuItem} ${styles.menuItemDisabled}`}
                      >
                        <span className={styles.themeDotSpacer} aria-hidden="true" />
                        {t('nav.themeDark')}
                      </button>
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        role="menuitemradio"
                        aria-checked="false"
                        className={`${styles.accountMenuItem} ${styles.menuItemDisabled}`}
                      >
                        <span className={styles.themeDotSpacer} aria-hidden="true" />
                        {t('nav.themeLight')}
                      </button>
                    </div>

                    <button type="button" role="menuitem" className={styles.accountMenuItem} onClick={signOut}>
                      <LogOut size={15} aria-hidden="true" /> {t('nav.signOut')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className={styles.pageContent} id="admin-main">
            {children}
          </main>
        </div>

        {inspector && (
          <aside className={styles.inspector} aria-label={inspector.title}>
            <div className={styles.inspectorHeader}>
              <strong>{inspector.title}</strong>
              <button type="button" className={styles.iconButton} onClick={closeInspector} aria-label="ইনস্পেক্টর বন্ধ করুন">
                <X size={17} />
              </button>
            </div>
            <div className={styles.inspectorBody}>{inspector.content}</div>
          </aside>
        )}
      </div>

      {contextCollapsed && (
        <button
          type="button"
          className={styles.expandContextButton}
          onClick={() => setContextCollapsed(false)}
          aria-label={t('nav.expandContext')}
          title={t('nav.expandContext')}
        >
          <PanelLeft size={17} />
        </button>
      )}
    </InspectorContext.Provider>
  );
}
