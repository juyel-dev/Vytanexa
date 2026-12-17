'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Command,
  FileText,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MoreHorizontal,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import styles from './prototype.module.css';

type SideMode = 'expanded' | 'compact' | 'hover';
type NavItem = { label: string; icon: LucideIcon; count?: string; critical?: boolean };
type NavGroup = { label: string; items: NavItem[] };

const navGroups: NavGroup[] = [
  { label: 'Workspace', items: [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Doctors', icon: Stethoscope, count: '24' },
    { label: 'Hospitals & clinics', icon: Building2 },
    { label: 'People', icon: Users },
  ] },
  { label: 'Operations', items: [
    { label: 'Review centre', icon: ShieldCheck, count: '8' },
    { label: 'Appointments', icon: CalendarDays },
    { label: 'Content library', icon: FileText },
    { label: 'Diagnostics', icon: FlaskConical },
  ] },
  { label: 'System', items: [
    { label: 'Insights', icon: Activity },
    { label: 'Preferences', icon: Settings2 },
  ] },
  { label: 'Elevated access', items: [
    { label: 'God Mode', icon: ShieldAlert, critical: true },
  ] },
];

const commandItems = navGroups.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.label })),
);
const activityItems = [
  { initials: 'SM', title: 'Dr. S. Mukherjee profile verified', meta: 'Doctor verification · 8 min ago', tone: 'blue' },
  { initials: 'AR', title: 'New clinic listing submitted', meta: 'Listing review · 26 min ago', tone: 'violet' },
  { initials: 'NK', title: 'Patient review flagged for review', meta: 'Moderation · 54 min ago', tone: 'amber' },
];

function initialsFromName(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '').join('') || 'VA';
}

export function ShellPrototype({ adminName, role }: { adminName: string; role: string }) {
  const [mode, setMode] = useState<SideMode>('expanded');
  const [hoverOpen, setHoverOpen] = useState(false);
  const [activePage, setActivePage] = useState('Overview');
  const [accountOpen, setAccountOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const expanded = mode === 'expanded' || (mode === 'hover' && hoverOpen);
  const initials = initialsFromName(adminName);
  const filteredCommands = useMemo(
    () => commandItems.filter((item) =>
      (item.label + ' ' + item.group).toLowerCase().includes(commandQuery.toLowerCase()),
    ),
    [commandQuery],
  );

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
  }, [commandOpen]);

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
        {mobileOpen && <button className={styles.mobileBackdrop} aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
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
              <span className={styles.brandCaption}>ADMIN CONSOLE</span>
            </div>
            <span className={styles.brandSpark} />
          </div>

          <div className={styles.workspaceChip}>
            <span className={styles.workspaceIcon}><Building2 size={15} /></span>
            <span className={styles.workspaceText}>Healthcare network</span>
            <ChevronDown className={styles.workspaceChevron} size={14} />
          </div>

          <nav className={styles.navigation} aria-label="Admin navigation">
            {navGroups.map((group) => (
              <div className={styles.navGroup} key={group.label}>
                <div className={styles.groupLabel}><span>{group.label}</span><span className={styles.groupRule} /></div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.label;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => selectPage(item.label)}
                      title={!expanded ? item.label : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={[
                        styles.navItem,
                        active ? styles.navItemActive : '',
                        item.critical ? styles.navItemCritical : '',
                      ].join(' ')}
                    >
                      <span className={styles.navIcon}><Icon size={18} strokeWidth={1.9} /></span>
                      <span className={styles.navLabel}>{item.label}</span>
                      {item.count && <span className={styles.navCount}>{item.count}</span>}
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
              <span className={styles.statusLabel}>All systems operational</span>
            </div>
            <div className={styles.sidebarControlWrap}>
              {modeOpen && (
                <div className={styles.modeMenu} role="menu" aria-label="Sidebar display mode">
                  <div className={styles.modeMenuTitle}>Sidebar behaviour</div>
                  {([
                    ['expanded', 'Always expanded', 'Keep labels visible'],
                    ['compact', 'Compact rail', 'Icons only'],
                    ['hover', 'Expand on hover', 'Open when needed'],
                  ] as [SideMode, string, string][]).map(([value, title, desc]) => (
                    <button
                      key={value}
                      type="button"
                      role="menuitemradio"
                      aria-checked={mode === value}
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
                aria-label="Sidebar display settings"
                title="Sidebar display settings"
              >
                <Settings2 size={17} />
                <span className={styles.navLabel}>Display settings</span>
                <MoreHorizontal className={styles.controlMore} size={16} />
              </button>
            </div>
          </div>
        </aside>

        <section className={styles.mainColumn}>
          <header className={styles.topbar}>
            <div className={styles.topbarLeft}>
              <button className={styles.mobileMenuButton} onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={20} /></button>
              <div className={styles.breadcrumbs}>
                <span className={styles.crumbRoot}>Workspace</span>
                <ChevronRight size={14} />
                <span className={styles.crumbCurrent}>{activePage}</span>
              </div>
              <span className={styles.topbarDivider} />
              <span className={styles.environment}><span />Production workspace</span>
            </div>

            <div className={styles.topbarActions}>
              <button className={styles.searchButton} onClick={() => setCommandOpen(true)} aria-label="Open command search">
                <Search size={16} />
                <span>Search anything</span>
                <kbd><Command size={11} /> K</kbd>
              </button>
              <div className={styles.actionDivider} />
              <div className={styles.popoverWrap}>
                <button
                  className={[styles.iconButton, notificationsOpen ? styles.iconButtonActive : ''].join(' ')}
                  onClick={() => { setNotificationsOpen((open) => !open); setAccountOpen(false); }}
                  aria-label="Notifications"
                  aria-expanded={notificationsOpen}
                >
                  <Bell size={18} />
                  <span className={styles.notificationDot} />
                </button>
                {notificationsOpen && (
                  <div className={styles.notificationPopover}>
                    <div className={styles.popoverHeader}>
                      <div><strong>Notifications</strong><small>You’re all caught up on the essentials.</small></div>
                      <span className={styles.unreadPill}>3 new</span>
                    </div>
                    <div className={styles.notificationList}>
                      <div className={styles.notificationItem}><span className={styles.notificationIconBlue}><ShieldCheck size={16} /></span><div><strong>Verification queue updated</strong><small>8 doctor profiles need attention · 12 min ago</small></div><i /></div>
                      <div className={styles.notificationItem}><span className={styles.notificationIconAmber}><HeartPulse size={16} /></span><div><strong>New patient feedback</strong><small>A review was flagged for moderation · 1 hr ago</small></div><i /></div>
                      <div className={styles.notificationItem}><span className={styles.notificationIconViolet}><Users size={16} /></span><div><strong>Team access changed</strong><small>A moderator was added to your workspace · 3 hrs ago</small></div></div>
                    </div>
                    <button className={styles.popoverLink} onClick={() => selectPage('Review centre')}>Open review centre <ArrowUpRight size={14} /></button>
                  </div>
                )}
              </div>
              <div className={styles.popoverWrap}>
                <button
                  className={[styles.profileButton, accountOpen ? styles.profileButtonActive : ''].join(' ')}
                  onClick={() => { setAccountOpen((open) => !open); setNotificationsOpen(false); }}
                  aria-expanded={accountOpen}
                  aria-label="Open account menu"
                >
                  <span className={styles.avatar}>{initials}</span>
                  <span className={styles.profileMeta}><strong>{adminName}</strong><small>{role.replace(/_/g, ' ')}</small></span>
                  <ChevronDown size={15} className={styles.profileChevron} />
                </button>
                {accountOpen && (
                  <div className={styles.accountPopover}>
                    <div className={styles.accountHeader}>
                      <span className={styles.accountAvatar}>{initials}</span>
                      <div><strong>{adminName}</strong><small>{role.replace(/_/g, ' ')}</small><span className={styles.accountOnline}><i /> Active session</span></div>
                    </div>
                    <div className={styles.accountDivider} />
                    <button className={styles.accountOption} onClick={() => selectPage('Preferences')}><Settings2 size={16} /> Admin preferences <span>⌘ ,</span></button>
                    <button className={styles.accountOption} onClick={() => selectPage('Help & support')}><LifeBuoy size={16} /> Help & support</button>
                    <div className={styles.accountDivider} />
                    <button className={[styles.accountOption, styles.signOutOption].join(' ')} onClick={() => setAccountOpen(false)}><LogOut size={16} /> Sign out <small>Preview only</small></button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className={styles.content}>
            <div className={styles.contentTopline}>
              <div>
                <div className={styles.eyebrow}><span className={styles.eyebrowBar} /> HEALTHCARE OPERATIONS</div>
                <h1>{activePage === 'Overview' ? 'Good morning, ' + adminName.split(' ')[0] : activePage}</h1>
                <p className={styles.pageSubtitle}>{activePage === 'Overview' ? 'Here’s what’s happening across your Vytanexa network today.' : 'A focused workspace for ' + activePage.toLowerCase() + ' operations.'}</p>
              </div>
              <div className={styles.dateChip}><CalendarDays size={15} /><span>Thursday, 17 December 2026</span><ChevronDown size={13} /></div>
            </div>

            <section className={styles.heroPanel}>
              <div className={styles.heroContent}>
                <div className={styles.heroLabel}><span className={styles.heroPulse} /> LIVE NETWORK OVERVIEW</div>
                <h2>Care runs better<br /><em>when everything connects.</em></h2>
                <p>One clear view of your doctors, facilities and the work that needs attention.</p>
                <button className={styles.heroButton} onClick={() => selectPage('Insights')}>Explore network insights <ArrowUpRight size={15} /></button>
              </div>
              <div className={styles.heroVisual} aria-hidden="true">
                <div className={[styles.orbit, styles.orbitOne].join(' ')} />
                <div className={[styles.orbit, styles.orbitTwo].join(' ')} />
                <div className={[styles.orbit, styles.orbitThree].join(' ')} />
                <div className={styles.heroCore}><HeartPulse size={30} strokeWidth={1.7} /></div>
                <div className={[styles.floatNode, styles.nodeOne].join(' ')}><Users size={16} /><span>People</span></div>
                <div className={[styles.floatNode, styles.nodeTwo].join(' ')}><Stethoscope size={16} /><span>Care teams</span></div>
                <div className={[styles.floatNode, styles.nodeThree].join(' ')}><Building2 size={16} /><span>Facilities</span></div>
                <div className={styles.orbitSpark} />
              </div>
              <div className={styles.heroFoot}><span>CONNECTED CARE NETWORK</span><span>01 <i /> 04</span></div>
            </section>

            <div className={styles.sectionHeading}>
              <div><span className={styles.sectionKicker}>AT A GLANCE</span><h3>Network pulse</h3></div>
              <button className={styles.subtleAction} onClick={() => selectPage('Insights')}>View insights <ArrowUpRight size={14} /></button>
            </div>
            <section className={styles.metricGrid}>
              <article className={styles.metricCard}>
                <div className={styles.metricTop}><span className={styles.metricIconBlue}><Stethoscope size={18} /></span><span className={styles.metricTrend}><ArrowUpRight size={13} /> 12.8%</span></div>
                <span className={styles.metricLabel}>Verified doctors</span><strong>1,284</strong><div className={styles.metricFoot}><span>+42 this month</span><span className={styles.sparkline}><i /><i /><i /><i /><i /><i /><i /></span></div>
              </article>
              <article className={styles.metricCard}>
                <div className={styles.metricTop}><span className={styles.metricIconGreen}><Building2 size={18} /></span><span className={styles.metricTrend}><ArrowUpRight size={13} /> 6.4%</span></div>
                <span className={styles.metricLabel}>Care facilities</span><strong>426</strong><div className={styles.metricFoot}><span>Across 18 districts</span><span className={styles.metricMiniLine} /></div>
              </article>
              <article className={styles.metricCard}>
                <div className={styles.metricTop}><span className={styles.metricIconViolet}><Users size={18} /></span><span className={styles.metricNeutral}>Stable</span></div>
                <span className={styles.metricLabel}>Active members</span><strong>28.6k</strong><div className={styles.metricFoot}><span>+1,208 this month</span><span className={styles.metricMiniBars}><i /><i /><i /><i /><i /></span></div>
              </article>
              <article className={styles.metricCard}>
                <div className={styles.metricTop}><span className={styles.metricIconAmber}><Activity size={18} /></span><span className={styles.metricAttention}>Needs review</span></div>
                <span className={styles.metricLabel}>Pending actions</span><strong>18</strong><div className={styles.metricFoot}><span>Across 3 work queues</span><span className={styles.attentionBar}><i /></span></div>
              </article>
            </section>

            <div className={styles.lowerGrid}>
              <section className={styles.activityCard}>
                <div className={styles.cardHeading}><div><span className={styles.sectionKicker}>RECENT MOVEMENT</span><h3>Latest activity</h3></div><button className={styles.cardMore} aria-label="More activity options"><MoreHorizontal size={18} /></button></div>
                <div className={styles.activityList}>
                  {activityItems.map((item) => (
                    <div className={styles.activityRow} key={item.title}>
                      <span className={[styles.activityAvatar, styles[item.tone as 'blue' | 'violet' | 'amber']].join(' ')}>{item.initials}</span>
                      <div className={styles.activityText}><strong>{item.title}</strong><small>{item.meta}</small></div>
                      <ChevronRight size={16} className={styles.activityChevron} />
                    </div>
                  ))}
                </div>
                <button className={styles.activityLink} onClick={() => selectPage('Insights')}>See all activity <ArrowUpRight size={14} /></button>
              </section>

              <section className={styles.attentionCard}>
                <div className={styles.cardHeading}><div><span className={styles.sectionKicker}>YOUR ATTENTION</span><h3>Work to move forward</h3></div><span className={styles.attentionCount}>18</span></div>
                <button className={styles.queueRow} onClick={() => selectPage('Review centre')}><span className={styles.queueIconBlue}><ShieldCheck size={16} /></span><span><strong>Doctor verification</strong><small>8 profiles waiting for review</small></span><span className={styles.queueArrow}><ArrowUpRight size={15} /></span></button>
                <button className={styles.queueRow} onClick={() => selectPage('Review centre')}><span className={styles.queueIconAmber}><HeartPulse size={16} /></span><span><strong>Patient feedback</strong><small>6 items need moderation</small></span><span className={styles.queueArrow}><ArrowUpRight size={15} /></span></button>
                <button className={styles.queueRow} onClick={() => selectPage('Hospitals & clinics')}><span className={styles.queueIconViolet}><Building2 size={16} /></span><span><strong>Facility listings</strong><small>4 submissions to review</small></span><span className={styles.queueArrow}><ArrowUpRight size={15} /></span></button>
              </section>
            </div>

            <div className={styles.previewFootnote}><span><span /> CONCEPT PREVIEW</span><span>Illustrative interface · Sample figures · No live actions</span></div>
          </main>
        </section>
      </div>

      {commandOpen && (
        <div className={styles.commandOverlay} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setCommandOpen(false)}>
          <div className={styles.commandDialog} role="dialog" aria-modal="true" aria-label="Command search">
            <div className={styles.commandInputRow}><Search size={19} /><input autoFocus value={commandQuery} onChange={(event) => setCommandQuery(event.target.value)} placeholder="Search pages, people, actions…" /><kbd>ESC</kbd><button onClick={() => setCommandOpen(false)} aria-label="Close command search"><X size={17} /></button></div>
            <div className={styles.commandBody}>
              <div className={styles.commandCaption}>{commandQuery ? 'SEARCH RESULTS' : 'JUMP TO'}</div>
              {filteredCommands.length ? filteredCommands.map((item) => { const Icon = item.icon; return <button className={styles.commandResult} key={item.label} onClick={() => selectPage(item.label)}><span><Icon size={17} /></span><strong>{item.label}</strong><small>{item.group}</small><ArrowUpRight size={14} /></button>; }) : <div className={styles.commandEmpty}><Search size={20} /><span>No matching destination</span><small>Try another search term.</small></div>}
            </div>
            <div className={styles.commandFooter}><span><kbd>↑</kbd><kbd>↓</kbd> to navigate</span><span><kbd>↵</kbd> to open</span><span><kbd>ESC</kbd> to close</span></div>
          </div>
        </div>
      )}

      <Link className={styles.previewBadge} href="/"><span /> EXIT PREVIEW <i>·</i> SHELL 2.0</Link>
    </div>
  );
}
