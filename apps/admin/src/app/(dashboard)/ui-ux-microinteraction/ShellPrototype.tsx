'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useT } from '@vytanexa/i18n/client';
import {
  Activity,
  Ambulance,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  BarChart3,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  ClipboardList,
  Command,
  CreditCard,
  Droplet,
  FileCheck,
  FileText,
  Flag,
  FlaskConical,
  HeartPulse,
  Home,
  Image,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Newspaper,
  Palette,
  Search,
  ScrollText,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Star,
  Stethoscope,
  Tags,
  Users,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { NAV_GROUPS } from '@/lib/nav-config';
import type { AppRole } from '@/lib/supabase/auth-verify';
import styles from './prototype.module.css';

type SideMode = 'expanded' | 'compact' | 'hover';

const iconByHref: Record<string, LucideIcon> = {
  '/': LayoutDashboard,
  '/doctors': Stethoscope,
  '/doctor-claims': BadgeCheck,
  '/doctor-reviews': ClipboardCheck,
  '/doctor-photos': Image,
  '/doctor-listings': ClipboardList,
  '/hospitals': Building2,
  '/locations': MapPin,
  '/categories': Tags,
  '/blood-donors': Droplet,
  '/ambulance': Ambulance,
  '/moderation/reviews': Star,
  '/moderation/qa': MessageCircle,
  '/moderation/answers': FileCheck,
  '/moderation/reports': Flag,
  '/articles': Newspaper,
  '/symptoms': Activity,
  '/test-catalog': FlaskConical,
  '/qa': Stethoscope,
  '/polls': BarChart3,
  '/pages': FileText,
  '/notifications': Bell,
  '/leads': ClipboardList,
  '/subscriptions': CreditCard,
  '/ads': Megaphone,
  '/god-mode/homepage': Home,
  '/god-mode/theme': Palette,
  '/god-mode/footer': LayoutDashboard,
  '/god-mode/flags': Flag,
  '/god-mode/menu': Menu,
  '/analytics': BarChart3,
  '/admins': Users,
  '/agent': CircleHelp,
  '/audit-log': ScrollText,
  '/settings': Settings2,
};

const roleLabels: Record<AppRole, string> = {
  super_admin: 'সুপার অ্যাডমিন',
  admin: 'অ্যাডমিন',
  moderator: 'মডারেটর',
  editor: 'এডিটর',
};

const activityItems = [
  { initials: 'SM', title: 'ডা. এস. মুখার্জির প্রোফাইল যাচাই হয়েছে', meta: 'ডাক্তার যাচাই · ৮ মিনিট আগে', tone: 'blue' },
  { initials: 'AR', title: 'নতুন ক্লিনিক লিস্টিং জমা হয়েছে', meta: 'লিস্টিং রিভিউ · ২৬ মিনিট আগে', tone: 'violet' },
  { initials: 'NK', title: 'রোগীর একটি রিভিউ মডারেশনে এসেছে', meta: 'মডারেশন · ৫৪ মিনিট আগে', tone: 'amber' },
];

function initialsFromName(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '').join('') || 'VA';
}

export function ShellPrototype({ adminName, role }: { adminName: string; role: AppRole }) {
  const t = useT();
  const tDynamic = (key: string) => t(key as Parameters<typeof t>[0]);
  const visibleGroups = NAV_GROUPS
    .map((group) => ({ ...group, items: group.items.filter((item) => !item.roles || item.roles.includes(role)) }))
    .filter((group) => group.items.length > 0);
  const commandItems = visibleGroups.flatMap((group) => group.items.map((item) => ({
    ...item, label: tDynamic(item.labelKey), group: tDynamic(group.labelKey),
  })));
  const [mode, setMode] = useState<SideMode>('expanded');
  const [hoverOpen, setHoverOpen] = useState(false);
  const [activePage, setActivePage] = useState('');
  const [commandIndex, setCommandIndex] = useState(0);
  const accountRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<HTMLDivElement>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const expanded = mode === 'expanded' || (mode === 'hover' && hoverOpen);
  const initials = initialsFromName(adminName);
  const filteredCommands = commandItems.filter((item) => (item.label + ' ' + item.group).toLowerCase().includes(commandQuery.toLowerCase()));
  const currentPage = activePage || tDynamic('nav.dashboardHome');

  useEffect(() => {
    const handleKeys = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((open) => !open);
        setAccountOpen(false);
        setNotificationsOpen(false);
      }
      if (event.key === 'Escape') {
        setCommandOpen(false);
        setAccountOpen(false);
        setNotificationsOpen(false);
        setModeOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeys);
    return () => window.removeEventListener('keydown', handleKeys);
  }, []);

  useEffect(() => {
    if (!commandOpen) setCommandQuery('');
    setCommandIndex(0);
  }, [commandOpen, commandQuery]);

  useEffect(() => {
    const dismissOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (accountOpen && !accountRef.current?.contains(target)) setAccountOpen(false);
      if (notificationsOpen && !notificationRef.current?.contains(target)) setNotificationsOpen(false);
      if (modeOpen && !modeRef.current?.contains(target)) setModeOpen(false);
    };
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [accountOpen, notificationsOpen, modeOpen]);

  const selectPage = (label: string) => {
    setActivePage(label);
    setAccountOpen(false);
    setNotificationsOpen(false);
    setCommandOpen(false);
    setMobileOpen(false);
  };

  return (
    <div className={[styles.preview, mode === 'hover' ? styles.previewHover : ''].join(' ')}>
      <div className={styles.frame}>
        {mobileOpen && <button className={styles.mobileBackdrop} aria-label="নেভিগেশন বন্ধ করুন" onClick={() => setMobileOpen(false)} />}
        <aside
          className={[
            styles.sidebar,
            expanded ? styles.sidebarExpanded : styles.sidebarCompact,
            mode === 'hover' ? styles.sidebarHoverMode : '',
            mobileOpen ? styles.sidebarMobileOpen : '',
          ].join(' ')}
          onMouseEnter={() => mode === 'hover' && setHoverOpen(true)}
          onMouseLeave={() => mode === 'hover' && setHoverOpen(false)}
        >
          <div className={styles.brandRow}>
            <div className={styles.brandMark}><HeartPulse size={20} strokeWidth={2.3} /></div>
            <div className={styles.brandText}>
              <span className={styles.brandName}>vytanexa</span>
              <span className={styles.brandCaption}>অ্যাডমিন কনসোল</span>
            </div>
            <span className={styles.brandSpark} />
          </div>

          <div className={styles.workspaceChip}>
            <span className={styles.workspaceIcon}><Building2 size={15} /></span>
            <span className={styles.workspaceText}>Vytanexa স্বাস্থ্যসেবা নেটওয়ার্ক</span>
            <ChevronDown className={styles.workspaceChevron} size={14} />
          </div>

          <nav className={styles.navigation} aria-label="অ্যাডমিন নেভিগেশন">
            {visibleGroups.map((group) => (
              <div className={styles.navGroup} key={group.labelKey}>
                <div className={styles.groupLabel}><span>{tDynamic(group.labelKey)}</span><span className={styles.groupRule} /></div>
                {group.items.map((item) => {
                  const Icon = iconByHref[item.href] ?? CircleHelp;
                  const itemLabel = tDynamic(item.labelKey);
                  const active = currentPage === itemLabel;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => selectPage(itemLabel)}
                      title={!expanded ? itemLabel : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={[
                        styles.navItem,
                        active ? styles.navItemActive : '',
                        item.href.startsWith('/god-mode/') ? styles.navItemCritical : '',
                      ].join(' ')}
                    >
                      <span className={styles.navIcon}><Icon size={18} strokeWidth={1.9} /></span>
                      <span className={styles.navLabel}>{itemLabel}</span>
                      {item.href === '/doctor-claims' && <span className={styles.navCount}>৮</span>}{item.href === '/moderation/reviews' && <span className={styles.navCount}>৬</span>}
                      {active && <span className={styles.activeAura} />}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className={styles.sidebarBottom}>
            <div className={styles.sidebarStatus}>
              <span className={styles.statusOrb} />
              <span className={styles.statusLabel}>সব সিস্টেম সচল</span>
            </div>
            <div className={styles.sidebarControlWrap} ref={modeRef}>
              {modeOpen && (
                <div className={styles.modeMenu} role="group" aria-label="সাইডবারের ধরন">
                  <div className={styles.modeMenuTitle}>সাইডবারের ধরন</div>
                  {([
                    ['expanded', 'সবসময় বড়', 'সব লেবেল দেখাবে'],
                    ['compact', 'কমপ্যাক্ট', 'শুধু আইকন'],
                    ['hover', 'হোভারে বড় হবে', 'প্রয়োজনে খুলবে'],
                  ] as [SideMode, string, string][]).map(([value, title, desc]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={mode === value}
                      className={styles.modeOption}
                      onClick={() => { setMode(value); setHoverOpen(false); setModeOpen(false); }}
                    >
                      <span className={styles.modeOptionText}><strong>{title}</strong><small>{desc}</small></span>
                      {mode === value && <Check size={16} />}
                    </button>
                  ))}
                </div>
              )}
              <button
                className={styles.sidebarControl}
                onClick={() => setModeOpen((open) => !open)}
                aria-expanded={modeOpen}
                aria-label="সাইডবার সেটিংস"
                title="সাইডবার সেটিংস"
              >
                <Settings2 size={17} />
                <span className={styles.navLabel}>ডিসপ্লে সেটিংস</span>
                <MoreHorizontal className={styles.controlMore} size={16} />
              </button>
            </div>
          </div>
        </aside>

        <section className={styles.mainColumn}>
          <header className={styles.topbar}>
            <div className={styles.topbarLeft}>
              <button className={styles.mobileMenuButton} onClick={() => setMobileOpen(true)} aria-label="নেভিগেশন খুলুন"><Menu size={20} /></button>
              <div className={styles.breadcrumbs}>
                <span className={styles.crumbRoot}>Vytanexa</span>
                <ChevronRight size={14} />
                <span className={styles.crumbCurrent}>{currentPage}</span>
              </div>
              <span className={styles.topbarDivider} />
              <span className={styles.environment}><span />ডিজাইন প্রিভিউ</span>
            </div>

            <div className={styles.topbarActions}>
              <button className={styles.searchButton} onClick={() => setCommandOpen(true)} aria-label="কমান্ড সার্চ খুলুন">
                <Search size={16} />
                <span>মেনু বা পেজ খুঁজুন</span>
                <kbd><Command size={11} /> K</kbd>
              </button>
              <div className={styles.actionDivider} />
              <div className={styles.popoverWrap} ref={notificationRef}>
                <button
                  className={[styles.iconButton, notificationsOpen ? styles.iconButtonActive : ''].join(' ')}
                  onClick={() => { setNotificationsOpen((open) => !open); setAccountOpen(false); }}
                  aria-label="নোটিফিকেশন"
                  aria-expanded={notificationsOpen}
                >
                  <Bell size={18} />
                  <span className={styles.notificationDot} />
                </button>
                {notificationsOpen && (
                  <div className={styles.notificationPopover}>
                    <div className={styles.popoverHeader}>
                      <div><strong>নোটিফিকেশন</strong><small>গুরুত্বপূর্ণ আপডেটগুলো এখানে দেখা যাবে।</small></div>
                      <span className={styles.unreadPill}>৩টি নতুন</span>
                    </div>
                    <div className={styles.notificationList}>
                      <div className={styles.notificationItem}><span className={styles.notificationIconBlue}><ShieldCheck size={16} /></span><div><strong>ডাক্তার যাচাইয়ের তালিকা আপডেট হয়েছে</strong><small>৮টি প্রোফাইল যাচাই বাকি · ১২ মিনিট আগে</small></div><i /></div>
                      <div className={styles.notificationItem}><span className={styles.notificationIconAmber}><HeartPulse size={16} /></span><div><strong>নতুন রোগীর মতামত</strong><small>একটি রিভিউ মডারেশনের জন্য চিহ্নিত · ১ ঘণ্টা আগে</small></div><i /></div>
                      <div className={styles.notificationItem}><span className={styles.notificationIconViolet}><Users size={16} /></span><div><strong>টিমের অ্যাক্সেস পরিবর্তন হয়েছে</strong><small>একজন মডারেটর যোগ হয়েছেন · ৩ ঘণ্টা আগে</small></div></div>
                    </div>
                    <button className={styles.popoverLink} onClick={() => selectPage(tDynamic('nav.reviews'))}>রিভিউ সেন্টার খুলুন <ArrowUpRight size={14} /></button>
                  </div>
                )}
              </div>
              <div className={styles.popoverWrap} ref={accountRef}>
                <button
                  className={[styles.profileButton, accountOpen ? styles.profileButtonActive : ''].join(' ')}
                  onClick={() => { setAccountOpen((open) => !open); setNotificationsOpen(false); }}
                  aria-expanded={accountOpen}
                  aria-label="অ্যাকাউন্ট মেনু খুলুন"
                >
                  <span className={styles.avatar}>{initials}</span>
                  <span className={styles.profileMeta}><strong>{adminName}</strong><small>{roleLabels[role]}</small></span>
                  <ChevronDown size={15} className={styles.profileChevron} />
                </button>
                {accountOpen && (
                  <div className={styles.accountPopover}>
                    <div className={styles.accountHeader}>
                      <span className={styles.accountAvatar}>{initials}</span>
                      <div><strong>{adminName}</strong><small>{roleLabels[role]}</small><span className={styles.accountOnline}><i /> সক্রিয় সেশন</span></div>
                    </div>
                    <div className={styles.accountDivider} />
                    <button className={styles.accountOption} onClick={() => selectPage(tDynamic('nav.settings'))}><Settings2 size={16} /> অ্যাডমিন পছন্দসমূহ <span>⌘ ,</span></button>
                    <button className={styles.accountOption} onClick={() => selectPage('সহায়তা')}><LifeBuoy size={16} /> সহায়তা</button>
                    <div className={styles.accountDivider} />
                    <button type="button" disabled className={[styles.accountOption, styles.signOutOption].join(' ')}><LogOut size={16} /> সাইন আউট <small>প্রিভিউতে নিষ্ক্রিয়</small></button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className={styles.content}>
            <div className={styles.contentTopline}>
              <div>
                <div className={styles.eyebrow}><span className={styles.eyebrowBar} /> হেলথকেয়ার অপারেশনস</div>
                <h1>{currentPage === tDynamic('nav.dashboardHome') ? 'সুপ্রভাত, ' + adminName.split(' ')[0] : currentPage}</h1>
                <p className={styles.pageSubtitle}>{currentPage === tDynamic('nav.dashboardHome') ? 'আজ Vytanexa নেটওয়ার্কে কী ঘটছে, এক নজরে দেখে নিন।' : currentPage + ' সংক্রান্ত কাজের জায়গা।'}</p>
              </div>
              <div className={styles.dateChip}><CalendarDays size={15} /><span>বৃহস্পতিবার, ১৭ ডিসেম্বর ২০২৬</span><ChevronDown size={13} /></div>
            </div>

            <section className={styles.heroPanel}>
              <div className={styles.heroContent}>
                <div className={styles.heroLabel}><span className={styles.heroPulse} /> লাইভ নেটওয়ার্ক সারাংশ</div>
                <h2>সবকিছু সংযুক্ত থাকলে<br /><em>সেবার সমন্বয় আরও সহজ হয়।</em></h2>
                <p>ডাক্তার, হাসপাতাল এবং জরুরি কাজ—সবকিছু এক জায়গায়।</p>
                <button className={styles.heroButton} onClick={() => selectPage(tDynamic('nav.analytics'))}>নেটওয়ার্ক বিশ্লেষণ দেখুন <ArrowUpRight size={15} /></button>
              </div>
              <div className={styles.heroVisual} aria-hidden="true">
                <div className={[styles.orbit, styles.orbitOne].join(' ')} />
                <div className={[styles.orbit, styles.orbitTwo].join(' ')} />
                <div className={[styles.orbit, styles.orbitThree].join(' ')} />
                <div className={styles.heroCore}><HeartPulse size={30} strokeWidth={1.7} /></div>
                <div className={[styles.floatNode, styles.nodeOne].join(' ')}><Users size={16} /><span>মানুষ</span></div>
                <div className={[styles.floatNode, styles.nodeTwo].join(' ')}><Stethoscope size={16} /><span>চিকিৎসক দল</span></div>
                <div className={[styles.floatNode, styles.nodeThree].join(' ')}><Building2 size={16} /><span>হাসপাতাল</span></div>
                <div className={styles.orbitSpark} />
              </div>
              <div className={styles.heroFoot}><span>সংযুক্ত স্বাস্থ্যসেবা নেটওয়ার্ক</span><span>01 <i /> 04</span></div>
            </section>

            <div className={styles.sectionHeading}>
              <div><span className={styles.sectionKicker}>এক নজরে</span><h3>নেটওয়ার্কের অবস্থা</h3></div>
              <button className={styles.subtleAction} onClick={() => selectPage(tDynamic('nav.analytics'))}>বিশ্লেষণ দেখুন <ArrowUpRight size={14} /></button>
            </div>
            <section className={styles.metricGrid}>
              <article className={styles.metricCard}>
                <div className={styles.metricTop}><span className={styles.metricIconBlue}><Stethoscope size={18} /></span><span className={styles.metricTrend}><ArrowUpRight size={13} /> 12.8%</span></div>
                <span className={styles.metricLabel}>যাচাইকৃত ডাক্তার</span><strong>1,284</strong><div className={styles.metricFoot}><span>এই মাসে +৪২</span><span className={styles.sparkline}><i /><i /><i /><i /><i /><i /><i /></span></div>
              </article>
              <article className={styles.metricCard}>
                <div className={styles.metricTop}><span className={styles.metricIconGreen}><Building2 size={18} /></span><span className={styles.metricTrend}><ArrowUpRight size={13} /> 6.4%</span></div>
                <span className={styles.metricLabel}>হাসপাতাল ও ক্লিনিক</span><strong>426</strong><div className={styles.metricFoot}><span>১৮টি জেলায়</span><span className={styles.metricMiniLine} /></div>
              </article>
              <article className={styles.metricCard}>
                <div className={styles.metricTop}><span className={styles.metricIconViolet}><Users size={18} /></span><span className={styles.metricNeutral}>স্থিতিশীল</span></div>
                <span className={styles.metricLabel}>সক্রিয় সদস্য</span><strong>28.6k</strong><div className={styles.metricFoot}><span>এই মাসে +১,২০৮</span><span className={styles.metricMiniBars}><i /><i /><i /><i /><i /></span></div>
              </article>
              <article className={styles.metricCard}>
                <div className={styles.metricTop}><span className={styles.metricIconAmber}><Activity size={18} /></span><span className={styles.metricAttention}>রিভিউ প্রয়োজন</span></div>
                <span className={styles.metricLabel}>অপেক্ষমাণ কাজ</span><strong>18</strong><div className={styles.metricFoot}><span>৩টি কাজের তালিকায়</span><span className={styles.attentionBar}><i /></span></div>
              </article>
            </section>

            <div className={styles.lowerGrid}>
              <section className={styles.activityCard}>
                <div className={styles.cardHeading}><div><span className={styles.sectionKicker}>সাম্প্রতিক কার্যকলাপ</span><h3>সর্বশেষ কার্যকলাপ</h3></div><button className={styles.cardMore} aria-label="কার্যকলাপের অতিরিক্ত বিকল্প"><MoreHorizontal size={18} /></button></div>
                <div className={styles.activityList}>
                  {activityItems.map((item) => (
                    <div className={styles.activityRow} key={item.title}>
                      <span className={[styles.activityAvatar, styles[item.tone as 'blue' | 'violet' | 'amber']].join(' ')}>{item.initials}</span>
                      <div className={styles.activityText}><strong>{item.title}</strong><small>{item.meta}</small></div>
                      <ChevronRight size={16} className={styles.activityChevron} />
                    </div>
                  ))}
                </div>
                <button className={styles.activityLink} onClick={() => selectPage(tDynamic('nav.analytics'))}>সব কার্যকলাপ দেখুন <ArrowUpRight size={14} /></button>
              </section>

              <section className={styles.attentionCard}>
                <div className={styles.cardHeading}><div><span className={styles.sectionKicker}>আপনার নজরে প্রয়োজন</span><h3>যে কাজগুলো বাকি</h3></div><span className={styles.attentionCount}>18</span></div>
                <button className={styles.queueRow} onClick={() => selectPage(tDynamic('nav.doctorClaims'))}><span className={styles.queueIconBlue}><ShieldCheck size={16} /></span><span><strong>ডাক্তার যাচাই</strong><small>৮টি প্রোফাইল রিভিউয়ের অপেক্ষায়</small></span><span className={styles.queueArrow}><ArrowUpRight size={15} /></span></button>
                <button className={styles.queueRow} onClick={() => selectPage(tDynamic('nav.reviews'))}><span className={styles.queueIconAmber}><HeartPulse size={16} /></span><span><strong>রোগীর মতামত</strong><small>৬টি আইটেম মডারেশন বাকি</small></span><span className={styles.queueArrow}><ArrowUpRight size={15} /></span></button>
                <button className={styles.queueRow} onClick={() => selectPage(tDynamic('nav.hospitals'))}><span className={styles.queueIconViolet}><Building2 size={16} /></span><span><strong>হাসপাতাল লিস্টিং</strong><small>৪টি আবেদন রিভিউ বাকি</small></span><span className={styles.queueArrow}><ArrowUpRight size={15} /></span></button>
              </section>
            </div>

            <div className={styles.previewFootnote}><span><span /> ডিজাইন প্রিভিউ</span><span>নমুনা ডেটা · কোনো লাইভ অ্যাকশন নয়</span></div>
          </main>
        </section>
      </div>

      {commandOpen && (
        <div className={styles.commandOverlay} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setCommandOpen(false)}>
          <div className={styles.commandDialog} role="dialog" aria-modal="true" aria-label="কমান্ড সার্চ">
            <div className={styles.commandInputRow}><Search size={19} /><input autoFocus value={commandQuery} onChange={(event) => setCommandQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'ArrowDown') { event.preventDefault(); setCommandIndex((index) => Math.min(index + 1, filteredCommands.length - 1)); } else if (event.key === 'ArrowUp') { event.preventDefault(); setCommandIndex((index) => Math.max(index - 1, 0)); } else if (event.key === 'Enter' && filteredCommands[commandIndex]) { event.preventDefault(); selectPage(filteredCommands[commandIndex].label); } }} placeholder="পেজ, মেনু ও কাজ খুঁজুন…" aria-activedescendant={filteredCommands[commandIndex] ? 'command-' + filteredCommands[commandIndex].href.replace(/[^a-z0-9]/gi, '-') : undefined} /><kbd>ESC</kbd><button onClick={() => setCommandOpen(false)} aria-label="কমান্ড সার্চ বন্ধ করুন"><X size={17} /></button></div>
            <div className={styles.commandBody}>
              <div className={styles.commandCaption}>{commandQuery ? 'সার্চ রেজাল্ট' : 'দ্রুত যান'}</div>
              {filteredCommands.length ? filteredCommands.map((item, index) => { const Icon = iconByHref[item.href] ?? CircleHelp; return <button id={'command-' + item.href.replace(/[^a-z0-9]/gi, '-')} aria-selected={commandIndex === index} className={[styles.commandResult, commandIndex === index ? styles.commandResultActive : ''].join(' ')} key={item.href} onMouseEnter={() => setCommandIndex(index)} onClick={() => selectPage(item.label)}><span><Icon size={17} /></span><strong>{item.label}</strong><small>{item.group}</small><ArrowUpRight size={14} /></button>; }) : <div className={styles.commandEmpty}><Search size={20} /><span>কোনো মিল পাওয়া যায়নি</span><small>অন্য শব্দ দিয়ে খুঁজুন।</small></div>}
            </div>
            <div className={styles.commandFooter}><span><kbd>↑</kbd><kbd>↓</kbd> নেভিগেট করতে</span><span><kbd>↵</kbd> খুলতে</span><span><kbd>ESC</kbd> বন্ধ করতে</span></div>
          </div>
        </div>
      )}

      <Link className={styles.previewBadge} href="/"><span /> প্রিভিউ বন্ধ করুন <i>·</i> SHELL 2.0</Link>
    </div>
  );
}
