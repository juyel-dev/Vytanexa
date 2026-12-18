'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';
import {
  Activity,
  Ambulance,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  Bot,
  BriefcaseBusiness,
  Building2,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Circle,
  Command,
  CreditCard,
  Droplet,
  FileEdit,
  FileText,
  Files,
  Flag,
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
  canSeeAdminNavItem,
  getActiveAdminArea,
  getActiveAdminItem,
  type AdminArea,
} from '@/lib/nav-config';
import type { AppRole } from '@/lib/supabase/auth-verify';
import styles from './AdminShell.module.css';

type SessionView = {
  name: string;
  role: AppRole;
  permissions?: Record<string, unknown>;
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
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase() || 'A';
}

function getVisibleGroups(area: AdminArea, session: SessionView) {
  return area.groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        canSeeAdminNavItem(session.role, session.permissions, item)
      ),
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
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const translate = useT();
  const t = (key: string) => translate(key as Parameters<typeof translate>[0]);

  const activeArea = getActiveAdminArea(pathname);
  const activeItem = getActiveAdminItem(pathname);
  const visibleGroups = useMemo(
    () => getVisibleGroups(activeArea, session),
    [activeArea, session.role, session.permissions]
  );
  const visibleAreas = useMemo(
    () => ADMIN_AREAS.filter((area) =>
      area.groups.some((group) =>
        group.items.some((item) => canSeeAdminNavItem(session.role, session.permissions, item))
      )
    ),
    [session.role, session.permissions]
  );
  const visibleItems = useMemo(
    () => ADMIN_AREAS.flatMap((area) =>
      area.groups.flatMap((group) =>
        group.items.filter((item) =>
          canSeeAdminNavItem(session.role, session.permissions, item)
        )
      )
    ),
    [session.role, session.permissions]
  );

  const [contextCollapsed, setContextCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navQuery, setNavQuery] = useState('');
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [commandIndex, setCommandIndex] = useState(0);
  const [attentionOpen, setAttentionOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [inspector, setInspector] = useState<{ title: string; content: ReactNode } | null>(null);
  const commandInput = useRef<HTMLInputElement>(null);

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
    setNavQuery('');
  }, [activeArea, pathname]);

  useEffect(() => {
    if (!commandOpen) return;
    const handle = window.requestAnimationFrame(() => commandInput.current?.focus());
    return () => window.cancelAnimationFrame(handle);
  }, [commandOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen(true);
        setAttentionOpen(false);
        setAccountOpen(false);
      }
      if (event.key === 'Escape') {
        setCommandOpen(false);
        setAttentionOpen(false);
        setAccountOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!attentionOpen && !accountOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (!target.closest('[data-admin-popover]')) {
        setAttentionOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [attentionOpen, accountOpen]);

  const commandItems = useMemo(() => {
    const query = commandQuery.trim().toLocaleLowerCase();
    return visibleItems
      .map((item) => {
        const area = ADMIN_AREAS.find((candidate) =>
          candidate.groups.some((group) => group.items.some((entry) => entry.href === item.href))
        );
        return {
          ...item,
          label: t(item.labelKey),
          areaLabel: t(area?.labelKey ?? 'nav.areaOverview'),
        };
      })
      .filter((item) =>
        !query ||
        item.label.toLocaleLowerCase().includes(query) ||
        item.areaLabel.toLocaleLowerCase().includes(query)
      )
      .slice(0, 10);
  }, [visibleItems, commandQuery, translate]);

  useEffect(() => {
    setCommandIndex(0);
  }, [commandQuery, commandOpen]);

  const attentionItems = useMemo(
    () => visibleItems
      .filter((item) => item.badgeKey)
      .map((item) => ({
        ...item,
        label: t(item.labelKey),
        count: badgeCounts[item.badgeKey as string] ?? null,
      })),
    [visibleItems, badgeCounts, translate]
  );
  const attentionTotal = attentionItems.reduce(
    (sum, item) => sum + (typeof item.count === 'number' ? item.count : 0),
    0
  );
  const attentionUnavailable = attentionItems.some((item) => item.count === null);
  const attentionTotalLabel = attentionUnavailable ? '—' : attentionTotal > 99 ? '99+' : String(attentionTotal);
  const pageLabel = activeItem ? t(activeItem.labelKey) : t(activeArea.labelKey);
  const initials = roleInitials(session.name);

  const toggleGroup = (id: string) => {
    setOpenGroups((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openCommandPalette = () => {
    setCommandOpen(true);
    setCommandQuery('');
    setCommandIndex(0);
    setAttentionOpen(false);
    setAccountOpen(false);
  };

  const navigateTo = (href: string) => {
    setCommandOpen(false);
    setMobileNavOpen(false);
    setNavQuery('');
    router.push(href);
  };

  const signOut = async () => {
    setAccountOpen(false);
    try {
      const response = await fetch('/api/admin/sign-out', { method: 'POST' });
      if (!response.ok) {
        toast.push('সাইন আউট করা যায়নি। আবার চেষ্টা করুন।', 'error');
        return;
      }
      router.replace('/login');
      router.refresh();
    } catch {
      toast.push('সংযোগ পাওয়া যায়নি। আবার চেষ্টা করুন।', 'error');
    }
  };

  const visibleSearch = navQuery.trim().toLocaleLowerCase();
  const filteredGroups = visibleGroups.map((group) => {
    const groupMatches = !!visibleSearch && t(group.labelKey).toLocaleLowerCase().includes(visibleSearch);
    return {
      ...group,
      filteredItems: groupMatches
        ? group.items
        : group.items.filter((item) =>
          !visibleSearch || t(item.labelKey).toLocaleLowerCase().includes(visibleSearch)
        ),
    };
  }).filter((group) => group.filteredItems.length > 0);

  const goToCommandItem = (href: string) => navigateTo(href);

  return (
    <InspectorContext.Provider value={{ openInspector, closeInspector }}>
      <div className={cx(
        styles.shell,
        contextCollapsed && styles.contextCollapsed,
        inspector && styles.hasInspector
      )}>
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
                  {area.id === 'moderation' && (attentionTotal > 0 || attentionUnavailable) && <i className={styles.railNotice} />}
                </Link>
              );
            })}
          </nav>
          <div className={styles.railSpacer} />
        </aside>

        {mobileNavOpen && <button className={styles.mobileVeil} onClick={() => setMobileNavOpen(false)} aria-label="নেভিগেশন বন্ধ করুন" />}

        <aside className={cx(styles.contextNav, mobileNavOpen && styles.contextNavOpen)} aria-label={t(activeArea.labelKey)}>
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
              <button type="button" onClick={() => setNavQuery('')} aria-label="খোঁজ মুছুন"><X size={14} /></button>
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
                      <ChevronRight className={isOpen ? styles.groupChevronOpen : styles.groupChevron} size={15} />
                    </button>
                    {isOpen && (
                      <div className={styles.groupItems}>
                        {group.filteredItems.map((item) => {
                          const active = pathMatches(pathname, item.href);
                          const count = item.badgeKey ? badgeCounts[item.badgeKey] ?? null : undefined;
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
                                <i className={styles.countUnavailable} title={t('nav.attentionUnavailable')} />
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
              <span>{t(activeArea.labelKey)}</span>
              {activeArea.id !== 'overview' && <ChevronRight size={14} aria-hidden="true" />}
              <strong>{pageLabel}</strong>
            </div>
            <div className={styles.topbarActions}>
              <button type="button" className={styles.searchButton} onClick={openCommandPalette}>
                <Search size={16} />
                <span>{t('common.search')}</span>
                <kbd>Ctrl K</kbd>
              </button>
              {attentionItems.length > 0 && (
                <div className={styles.popoverAnchor} data-admin-popover>
                  <button
                    type="button"
                    className={cx(styles.iconButton, attentionOpen && styles.iconButtonActive)}
                    onClick={() => {
                      setAttentionOpen((value) => !value);
                      setAccountOpen(false);
                    }}
                    aria-label={t('nav.attentionTitle')}
                    aria-expanded={attentionOpen}
                  >
                    <Bell size={18} />
                    {attentionTotal > 0 && <i className={styles.bellDot} />}
                    {attentionUnavailable && <i className={styles.bellUnavailable} />}
                  </button>
                  {attentionOpen && (
                    <div className={cx(styles.popover, styles.attentionPopover)} role="dialog" aria-label={t('nav.attentionTitle')}>
                      <div className={styles.popoverHeader}>
                        <div><b>{t('nav.attentionTitle')}</b><small>{t('nav.attentionDescription')}</small></div>
                        <span className={styles.attentionTotal}>{attentionTotalLabel}</span>
                      </div>
                      <div className={styles.attentionList}>
                        {attentionItems.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            className={styles.attentionItem}
                            onClick={() => setAttentionOpen(false)}
                          >
                            <span className={styles.attentionItemLabel}>{item.label}</span>
                            {item.count === null ? (
                              <span className={styles.unavailableLabel}>{t('nav.attentionUnavailable')}</span>
                            ) : (
                              <b>{item.count}</b>
                            )}
                          </Link>
                        ))}
                      </div>
                      <Link href="/" className={styles.popoverFooter} onClick={() => setAttentionOpen(false)}>
                        সব কাজের সারাংশ খুলুন <ArrowUpRight size={14} />
                      </Link>
                    </div>
                  )}
                </div>
              )}

              <div className={styles.popoverAnchor} data-admin-popover>
                <button
                  type="button"
                  className={styles.accountButton}
                  onClick={() => {
                    setAccountOpen((value) => !value);
                    setAttentionOpen(false);
                  }}
                  aria-expanded={accountOpen}
                  aria-label="অ্যাকাউন্ট মেনু"
                >
                  <span className={styles.accountAvatar}>{initials}</span>
                  <span className={styles.accountCopy}><b>{session.name}</b><small>{roleLabel(session.role)}</small></span>
                  <ChevronDown size={14} />
                </button>
                {accountOpen && (
                  <div className={cx(styles.popover, styles.accountPopover)} role="menu">
                    <div className={styles.accountPopoverHeader}>
                      <span className={styles.accountAvatarLarge}>{initials}</span>
                      <span><b>{session.name}</b><small>{roleLabel(session.role)}</small></span>
                    </div>
                    {session.role === 'super_admin' && (
                      <Link href="/settings" role="menuitem" className={styles.accountMenuItem} onClick={() => setAccountOpen(false)}>
                        <Settings size={15} /> সেটিংস
                      </Link>
                    )}
                    <button type="button" role="menuitem" className={styles.accountMenuItem} onClick={signOut}>
                      <LogOut size={15} /> {t('nav.signOut')}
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

      {commandOpen && (
        <div className={styles.commandVeil} role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCommandOpen(false);
        }}>
          <section className={styles.commandDialog} role="dialog" aria-modal="true" aria-label={t('nav.commandSearchPlaceholder')}>
            <div className={styles.commandInputRow}>
              <Command size={17} />
              <input
                ref={commandInput}
                value={commandQuery}
                onChange={(event) => setCommandQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    setCommandIndex((index) => Math.min(index + 1, Math.max(0, commandItems.length - 1)));
                  } else if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    setCommandIndex((index) => Math.max(0, index - 1));
                  } else if (event.key === 'Enter' && commandItems[commandIndex]) {
                    event.preventDefault();
                    goToCommandItem(commandItems[commandIndex].href);
                  }
                }}
                placeholder={t('nav.commandSearchPlaceholder')}
                aria-label={t('nav.commandSearchPlaceholder')}
              />
              <kbd>Esc</kbd>
            </div>
            <div className={styles.commandResults}>
              {commandItems.length === 0 ? (
                <p className={styles.noCommandResults}>{t('nav.commandSearchEmpty')}</p>
              ) : (
                commandItems.map((item, index) => (
                  <button
                    type="button"
                    key={item.href}
                    className={cx(styles.commandResult, index === commandIndex && styles.commandResultActive)}
                    onMouseEnter={() => setCommandIndex(index)}
                    onClick={() => goToCommandItem(item.href)}
                  >
                    <span className={styles.commandResultIcon}><Icon name={item.icon} size={16} /></span>
                    <span>{t(item.labelKey)}</span>
                    <small>{item.areaLabel}</small>
                  </button>
                ))
              )}
            </div>
            <div className={styles.commandFooter}>
              <span><kbd>↑</kbd><kbd>↓</kbd> চলাচল</span>
              <span><kbd>Enter</kbd> খুলুন</span>
            </div>
          </section>
        </div>
      )}
    </InspectorContext.Provider>
  );
}
