'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';
import {
  ArrowUpRight,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Command,
  Search,
  ShieldCheck,
  MessageCircle,
  FileCheck,
  Flag,
  X,
  LogOut,
  Menu,
  CircleHelp,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { NAV_GROUPS } from '@/lib/nav-config';
import type { AppRole } from '@/lib/supabase/auth-verify';
import { useToast } from '@/components/ui/Toast';
import { useAdminShell } from './AdminShellContext';
import styles from './AdminShell.module.css';

type Destination = {
  href: string;
  label: string;
  group: string;
  icon: string;
};

const ICONS: Record<string, LucideIcon> = {
  '/': Command,
  '/doctors': ShieldCheck,
  '/doctor-claims': ShieldCheck,
  '/doctor-reviews': FileCheck,
  '/doctor-photos': FileCheck,
  '/doctor-listings': FileCheck,
  '/hospitals': ShieldCheck,
  '/locations': ShieldCheck,
  '/categories': ShieldCheck,
  '/blood-donors': ShieldCheck,
  '/ambulance': ShieldCheck,
  '/moderation/reviews': ShieldCheck,
  '/moderation/qa': MessageCircle,
  '/moderation/answers': FileCheck,
  '/moderation/reports': Flag,
  '/articles': FileCheck,
  '/symptoms': CircleHelp,
  '/test-catalog': FileCheck,
  '/qa': MessageCircle,
  '/polls': FileCheck,
  '/pages': FileCheck,
  '/notifications': Bell,
  '/leads': FileCheck,
  '/subscriptions': FileCheck,
  '/ads': FileCheck,
  '/god-mode/homepage': ShieldCheck,
  '/god-mode/theme': ShieldCheck,
  '/god-mode/footer': ShieldCheck,
  '/god-mode/flags': Flag,
  '/god-mode/menu': FileCheck,
  '/analytics': ShieldCheck,
  '/admins': ShieldCheck,
  '/agent': CircleHelp,
  '/audit-log': FileCheck,
  '/settings': ShieldCheck,
};

const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: 'সুপার অ্যাডমিন',
  admin: 'অ্যাডমিন',
  moderator: 'মডারেটর',
  editor: 'এডিটর',
};

const ATTENTION_ITEMS = [
  { href: '/moderation/reviews', labelKey: 'nav.reviews', description: 'রিভিউ অনুমোদনের অপেক্ষায়', icon: ShieldCheck, tone: 'blue' },
  { href: '/moderation/qa', labelKey: 'nav.qa', description: 'প্রশ্ন মডারেশনের অপেক্ষায়', icon: MessageCircle, tone: 'violet' },
  { href: '/moderation/answers', labelKey: 'nav.answers', description: 'উত্তর মডারেশনের অপেক্ষায়', icon: FileCheck, tone: 'amber' },
  { href: '/moderation/reports', labelKey: 'nav.reports', description: 'রিপোর্ট পর্যালোচনার অপেক্ষায়', icon: Flag, tone: 'red' },
] as const;

function makeInitials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '').join('') || 'VA';
}

function destinationId(href: string) {
  return 'admin-command-' + href.replace(/[^a-z0-9]/gi, '-');
}

export function TopBar({
  session,
  badgeCounts,
}: {
  session: { name: string; role: AppRole };
  badgeCounts?: Record<string, number>;
}) {
  const t = useT();
  const tDynamic = (key: string) => t(key as Parameters<typeof t>[0]);
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const { setMobileNavigationOpen } = useAdminShell();

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [signingOut, setSigningOut] = useState(false);

  const notificationsRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const commandDialogRef = useRef<HTMLDivElement>(null);
  const commandInputRef = useRef<HTMLInputElement>(null);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const commandWasOpen = useRef(false);

  const visibleGroups = NAV_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.roles || item.roles.includes(session.role)),
    }))
    .filter((group) => group.items.length > 0);

  const destinations: Destination[] = visibleGroups.flatMap((group) =>
    group.items.map((item) => ({
      href: item.href,
      label: tDynamic(item.labelKey),
      group: tDynamic(group.labelKey),
      icon: item.icon,
    })),
  );

  const currentDestination = destinations
    .filter((item) => item.href === pathname ||
      (item.href !== '/' && pathname.startsWith(item.href + '/')))
    .sort((a, b) => b.href.length - a.href.length)[0];

  const currentGroup = currentDestination
    ? visibleGroups.find((group) => group.items.some((item) => item.href === currentDestination.href))
    : undefined;

  const pageTitle = currentDestination?.label ?? tDynamic('nav.dashboardHome');
  const groupTitle = currentGroup ? tDynamic(currentGroup.labelKey) : '';
  const initials = makeInitials(session.name);

  const filteredDestinations = useMemo(() => {
    const normalized = commandQuery.trim().toLocaleLowerCase();
    if (!normalized) return destinations;
    return destinations.filter((item) =>
      (item.label + ' ' + item.group).toLocaleLowerCase().includes(normalized),
    );
  }, [commandQuery, destinations]);

  const attentionItems = ATTENTION_ITEMS.map((item) => ({
    ...item,
    label: tDynamic(item.labelKey),
    count: badgeCounts?.[item.href] ?? 0,
  })).filter((item) => item.count > 0);

  const totalPending = attentionItems.reduce((sum, item) => sum + item.count, 0);

  const closeCommand = () => {
    setCommandOpen(false);
    setCommandQuery('');
    setSelectedIndex(0);
  };

  const openCommand = () => {
    setNotificationsOpen(false);
    setAccountOpen(false);
    setMobileNavigationOpen(false);
    setCommandQuery('');
    setSelectedIndex(0);
    setCommandOpen(true);
  };

  const navigateTo = (href: string) => {
    closeCommand();
    setNotificationsOpen(false);
    setAccountOpen(false);
    router.push(href);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (commandOpen) closeCommand();
        else openCommand();
      } else if (event.key === 'Escape') {
        setNotificationsOpen(false);
        setAccountOpen(false);
        setMobileNavigationOpen(false);
        if (commandOpen) closeCommand();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandOpen, setMobileNavigationOpen]);

  useEffect(() => {
    if (commandOpen) {
      requestAnimationFrame(() => commandInputRef.current?.focus());
    } else if (commandWasOpen.current) {
      searchTriggerRef.current?.focus();
    }
    commandWasOpen.current = commandOpen;
  }, [commandOpen]);

  useEffect(() => {
    if (!notificationsOpen && !accountOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (notificationsOpen && !notificationsRef.current?.contains(target)) setNotificationsOpen(false);
      if (accountOpen && !accountRef.current?.contains(target)) setAccountOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [notificationsOpen, accountOpen]);

  useEffect(() => {
    setNotificationsOpen(false);
    setAccountOpen(false);
    setMobileNavigationOpen(false);
  }, [pathname, setMobileNavigationOpen]);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const response = await fetch('/api/admin/sign-out', { method: 'POST' });
      if (!response.ok) {
        throw new Error('Sign-out request failed');
      }
      setAccountOpen(false);
      toast.push('সাইন আউট সফল হয়েছে', 'success');
      router.replace('/login');
      router.refresh();
    } catch {
      toast.push('সাইন আউট করা যায়নি। আবার চেষ্টা করুন।', 'error');
      setSigningOut(false);
    }
  };

  const handleCommandKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelectedIndex((index) => Math.min(index + 1, Math.max(filteredDestinations.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelectedIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && filteredDestinations[selectedIndex]) {
      event.preventDefault();
      navigateTo(filteredDestinations[selectedIndex].href);
    }
  };

  const trapCommandFocus = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab' || !commandDialogRef.current) return;
    const focusable = Array.from(
      commandDialogRef.current.querySelectorAll<HTMLElement>(
        'input:not([disabled]), button:not([disabled]), a[href]',
      ),
    ).filter((element) => element.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <>
      <header className={styles.topbar}>
        <div className={styles.topbarLeft}>
          <button
            type="button"
            className={styles.mobileMenuButton}
            aria-label="নেভিগেশন খুলুন"
            onClick={() => setMobileNavigationOpen(true)}
          >
            <Menu size={19} />
          </button>

          <nav className={styles.breadcrumbs} aria-label="আপনার অবস্থান">
            <span className={styles.breadcrumbRoot}>Vytanexa</span>
            <ChevronRight size={13} aria-hidden="true" />
            {groupTitle && groupTitle !== pageTitle && (
              <>
                <span className={styles.breadcrumbGroup}>{groupTitle}</span>
                <ChevronRight size={13} aria-hidden="true" />
              </>
            )}
            <span className={styles.breadcrumbCurrent} aria-current="page">{pageTitle}</span>
          </nav>

          <span className={styles.topbarDivider} aria-hidden="true" />
          <span className={styles.workspaceStatus}>
            <span className={styles.workspaceStatusDot} />
            অ্যাডমিন ওয়ার্কস্পেস
          </span>
        </div>

        <div className={styles.topbarActions}>
          <button
            ref={searchTriggerRef}
            type="button"
            className={styles.searchTrigger}
            onClick={openCommand}
            aria-label="পেজ খুঁজুন"
          >
            <Search size={15} aria-hidden="true" />
            <span>পেজ খুঁজুন</span>
            <kbd><Command size={10} aria-hidden="true" /> K</kbd>
          </button>

          <span className={styles.actionDivider} aria-hidden="true" />

          <div className={styles.popoverWrap} ref={notificationsRef}>
            <button
              type="button"
              className={styles.iconButton}
              aria-label={totalPending > 0 ? 'অপেক্ষমাণ কাজ, ' + totalPending : 'অপেক্ষমাণ কাজ'}
              aria-expanded={notificationsOpen}
              aria-controls="admin-attention-popover"
              onClick={() => {
                setNotificationsOpen((open) => !open);
                setAccountOpen(false);
              }}
            >
              <Bell size={18} aria-hidden="true" />
              {totalPending > 0 && (
                <span className={styles.notificationCount} aria-hidden="true">
                  {totalPending > 99 ? '99+' : totalPending}
                </span>
              )}
            </button>
            {notificationsOpen && (
              <section className={styles.popover} id="admin-attention-popover" aria-label="অপেক্ষমাণ কাজের তালিকা">
                <div className={styles.popoverHeader}>
                  <div>
                    <strong>আপনার করণীয়</strong>
                    <small>মডারেশন কিউ থেকে লাইভ অপেক্ষমাণ সংখ্যা</small>
                  </div>
                  {totalPending > 0 && (
                    <span className={styles.unreadPill}>{totalPending > 99 ? '99+' : totalPending} বাকি</span>
                  )}
                </div>
                {attentionItems.length > 0 ? (
                  <div className={styles.notificationList}>
                    {attentionItems.map((item) => {
                      const Icon = item.icon;
                      const toneClass = item.tone === 'amber'
                        ? styles.notificationIconAmber
                        : item.tone === 'violet'
                          ? styles.notificationIconViolet
                          : '';
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={styles.notificationRow}
                          onClick={() => setNotificationsOpen(false)}
                        >
                          <span className={styles.notificationIcon + (toneClass ? ' ' + toneClass : '')}>
                            <Icon size={16} aria-hidden="true" />
                          </span>
                          <span className={styles.notificationText}>
                            <strong>{item.label}</strong>
                            <small>{item.description}</small>
                          </span>
                          <span className={styles.notificationNumber}>{item.count > 99 ? '99+' : item.count}</span>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className={styles.emptyNotifications}>
                    <CheckCircle2 size={20} aria-hidden="true" />
                    <strong>এ মুহূর্তে অপেক্ষমাণ কাজ নেই</strong>
                    <small>মডারেশন কিউ আপডেট হলে এখানে দেখা যাবে।</small>
                  </div>
                )}
                <Link
                  href="/notifications"
                  className={styles.popoverFooter}
                  onClick={() => setNotificationsOpen(false)}
                >
                  নোটিফিকেশন পেজ খুলুন <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </section>
            )}
          </div>

          <div className={styles.popoverWrap} ref={accountRef}>
            <button
              type="button"
              className={styles.profileTrigger}
              aria-label="অ্যাকাউন্ট মেনু খুলুন"
              aria-expanded={accountOpen}
              aria-controls="admin-account-popover"
              onClick={() => {
                setAccountOpen((open) => !open);
                setNotificationsOpen(false);
              }}
            >
              <span className={styles.profileAvatar} aria-hidden="true">{initials}</span>
              <span className={styles.profileMeta}>
                <strong>{session.name}</strong>
                <small>{ROLE_LABELS[session.role]}</small>
              </span>
              <ChevronDown className={styles.profileChevron} size={14} aria-hidden="true" />
            </button>
            {accountOpen && (
              <section className={styles.popover + ' ' + styles.accountPopover} id="admin-account-popover" aria-label="অ্যাকাউন্ট">
                <div className={styles.accountHeader}>
                  <span className={styles.accountAvatar} aria-hidden="true">{initials}</span>
                  <span className={styles.accountIdentity}>
                    <strong>{session.name}</strong>
                    <small>{ROLE_LABELS[session.role]}</small>
                    <span className={styles.accountActive}><i /> সক্রিয় অ্যাডমিন সেশন</span>
                  </span>
                </div>
                <div className={styles.accountDivider} />
                <button
                  type="button"
                  className={styles.signOutButton}
                  onClick={handleSignOut}
                  disabled={signingOut}
                >
                  <LogOut size={15} aria-hidden="true" />
                  {signingOut ? 'সাইন আউট হচ্ছে…' : 'সাইন আউট'}
                </button>
              </section>
            )}
          </div>
        </div>
      </header>

      {commandOpen && (
        <div
          className={styles.commandOverlay}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeCommand();
          }}
        >
          <div
            ref={commandDialogRef}
            className={styles.commandDialog}
            role="dialog"
            aria-modal="true"
            aria-label="অ্যাডমিন পেজ খুঁজুন"
            onKeyDown={trapCommandFocus}
          >
            <div className={styles.commandSearchRow}>
              <Search size={18} aria-hidden="true" />
              <input
                ref={commandInputRef}
                className={styles.commandSearchInput}
                type="search"
                autoComplete="off"
                value={commandQuery}
                onChange={(event) => {
                  setCommandQuery(event.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleCommandKeyDown}
                placeholder="পেজ বা মেনুর নাম লিখুন…"
                aria-label="পেজ খুঁজুন"
                aria-activedescendant={filteredDestinations[selectedIndex]
                  ? destinationId(filteredDestinations[selectedIndex].href)
                  : undefined}
              />
              <kbd>ESC</kbd>
              <button type="button" className={styles.commandClose} onClick={closeCommand} aria-label="সার্চ বন্ধ করুন">
                <X size={16} />
              </button>
            </div>

            <div className={styles.commandBody}>
              <div className={styles.commandCaption}>
                {commandQuery.trim() ? 'সার্চ রেজাল্ট' : 'দ্রুত পেজ খুলুন'}
              </div>
              {filteredDestinations.length > 0 ? (
                filteredDestinations.map((item, index) => {
                  const Icon = ICONS[item.icon] ?? CircleHelp;
                  return (
                    <button
                      type="button"
                      id={destinationId(item.href)}
                      key={item.href}
                      className={styles.commandResult + (selectedIndex === index ? ' ' + styles.commandResultActive : '')}
                      aria-selected={selectedIndex === index}
                      onMouseEnter={() => setSelectedIndex(index)}
                      onClick={() => navigateTo(item.href)}
                    >
                      <span className={styles.commandResultIcon}>
                        <Icon size={16} aria-hidden="true" />
                      </span>
                      <strong>{item.label}</strong>
                      <small>{item.group}</small>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </button>
                  );
                })
              ) : (
                <div className={styles.commandEmpty}>
                  <Search size={20} aria-hidden="true" />
                  <strong>কোনো পেজ পাওয়া যায়নি</strong>
                  <small>অন্য শব্দ দিয়ে খুঁজে দেখুন।</small>
                </div>
              )}
            </div>

            <div className={styles.commandFooter}>
              <span><kbd>↑</kbd><kbd>↓</kbd> নেভিগেট</span>
              <span><kbd>↵</kbd> খুলুন</span>
              <span><kbd>ESC</kbd> বন্ধ</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
