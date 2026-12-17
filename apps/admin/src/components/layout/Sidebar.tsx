'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';
import {
  Activity, Ambulance, BadgeCheck, BarChart3, Bell, Bot, Building2, Check,
  ChevronDown, CircleHelp, ClipboardList, CreditCard, Droplet, FileCheck,
  FileText, Flag, FlaskConical, HeartPulse, Home, Image, LayoutDashboard,
  MapPin, Megaphone, MessageCircle, Newspaper, Palette, ScrollText, Settings,
  Smartphone, Star, Stethoscope, Tags, Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { NAV_GROUPS } from '@/lib/nav-config';
import type { AppRole } from '@/lib/supabase/auth-verify';
import { useAdminShell } from './AdminShellContext';
import styles from './AdminShell.module.css';

type SidebarMode = 'expanded' | 'compact' | 'hover';
const MODE_STORAGE_KEY = 'vytanexa-admin-sidebar-mode';

const ICONS: Record<string, LucideIcon> = {
  'layout-dashboard': LayoutDashboard,
  stethoscope: Stethoscope,
  'badge-check': BadgeCheck,
  'file-text': FileText,
  image: Image,
  'clipboard-list': ClipboardList,
  'building-2': Building2,
  'map-pin': MapPin,
  tags: Tags,
  droplet: Droplet,
  ambulance: Ambulance,
  star: Star,
  'message-circle': MessageCircle,
  'file-check': FileCheck,
  flag: Flag,
  newspaper: Newspaper,
  activity: Activity,
  'flask-conical': FlaskConical,
  bell: Bell,
  'credit-card': CreditCard,
  megaphone: Megaphone,
  home: Home,
  palette: Palette,
  smartphone: Smartphone,
  list: ClipboardList,
  'bar-chart-3': BarChart3,
  users: Users,
  bot: Bot,
  'scroll-text': ScrollText,
  settings: Settings,
};

const MODE_OPTIONS: Array<{ value: SidebarMode; label: string; description: string }> = [
  { value: 'expanded', label: 'সবসময় খোলা', description: 'সব navigation label দেখা যাবে' },
  { value: 'compact', label: 'কমপ্যাক্ট', description: 'শুধু আইকন দেখা যাবে' },
  { value: 'hover', label: 'হোভারে খুলবে', description: 'প্রয়োজনে hover বা focus করলে খুলবে' },
];

export function AdminSidebar({
  session,
  badgeCounts,
}: {
  session: { role: AppRole; name: string };
  badgeCounts?: Record<string, number>;
}) {
  const t = useT();
  const tDynamic = (key: string) => t(key as Parameters<typeof t>[0]);
  const pathname = usePathname();
  const { mobileNavigationOpen, setMobileNavigationOpen } = useAdminShell();
  const [mode, setMode] = useState<SidebarMode>('expanded');
  const [modeReady, setModeReady] = useState(false);
  const [pointerInside, setPointerInside] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const modeMenuRef = useRef<HTMLDivElement>(null);

  const visibleGroups = NAV_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.roles || item.roles.includes(session.role)),
    }))
    .filter((group) => group.items.length > 0);

  const expanded = mode === 'expanded' || (mode === 'hover' && (pointerInside || focusWithin));

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(MODE_STORAGE_KEY);
      if (stored === 'expanded' || stored === 'compact' || stored === 'hover') {
        setMode(stored);
      }
    } catch {
      // Storage can be unavailable in hardened browser contexts.
    }
    setModeReady(true);
  }, []);

  useEffect(() => {
    if (!modeReady) return;
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // The mode still works for this session when persistence is blocked.
    }
  }, [mode, modeReady]);

  useEffect(() => {
    if (!modeMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!modeMenuRef.current?.contains(event.target as Node)) setModeMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModeMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [modeMenuOpen]);

  const handleBlurCapture = (event: React.FocusEvent<HTMLElement>) => {
    const nextTarget = event.relatedTarget as Node | null;
    if (!nextTarget || !event.currentTarget.contains(nextTarget)) setFocusWithin(false);
  };

  const chooseMode = (nextMode: SidebarMode) => {
    setMode(nextMode);
    setPointerInside(false);
    setFocusWithin(false);
    setModeMenuOpen(false);
  };

  return (
    <>
      {mobileNavigationOpen && (
        <button
          type="button"
          className={styles.sidebarBackdrop}
          aria-label="সাইডবার বন্ধ করুন"
          onClick={() => setMobileNavigationOpen(false)}
        />
      )}
      <aside
        className={styles.sidebarRoot}
        data-mode={mode}
        data-expanded={expanded ? 'true' : 'false'}
        data-ready={modeReady ? 'true' : 'false'}
        data-mobile-open={mobileNavigationOpen ? 'true' : 'false'}
        aria-label="প্রশাসন নেভিগেশন"
        onMouseEnter={() => {
          if (mode === 'hover') setPointerInside(true);
        }}
        onMouseLeave={() => {
          if (mode === 'hover') setPointerInside(false);
        }}
        onFocusCapture={() => {
          if (mode === 'hover') setFocusWithin(true);
        }}
        onBlurCapture={handleBlurCapture}
      >
        <div className={styles.sidebarPanel}>
          <div className={styles.brandRow}>
            <div className={styles.brandMark} aria-hidden="true">
              <HeartPulse size={20} strokeWidth={2.25} />
            </div>
            <div className={styles.brandText}>
              <span className={styles.brandName}>vytanexa</span>
              <span className={styles.brandCaption}>ADMIN CONSOLE</span>
            </div>
            <span className={styles.brandSignal} aria-hidden="true" />
          </div>

          <div className={styles.workspaceSwitch} aria-label="Vytanexa Admin workspace">
            <span className={styles.workspaceIcon} aria-hidden="true">
              <Building2 size={15} />
            </span>
            <span className={styles.workspaceLabel}>Vytanexa Admin</span>
            <ChevronDown className={styles.workspaceChevron} size={14} aria-hidden="true" />
          </div>

          <nav className={styles.navigation} aria-label="অ্যাডমিন পেজ">
            {visibleGroups.map((group) => {
              const criticalGroup = group.labelKey === 'nav.godMode';
              return (
                <section
                  className={styles.navGroup + (criticalGroup ? ' ' + styles.navGroupCritical : '')}
                  key={group.labelKey}
                  aria-label={tDynamic(group.labelKey)}
                >
                  <div className={styles.groupLabel + (criticalGroup ? ' ' + styles.groupLabelCritical : '')}>
                    <span>{tDynamic(group.labelKey)}</span>
                    <span className={styles.groupRule} aria-hidden="true" />
                  </div>
                  <ul className={styles.navList}>
                    {group.items.map((item) => {
                      const Icon = ICONS[item.icon] ?? CircleHelp;
                      const isActive = pathname === item.href ||
                        (item.href !== '/' && pathname.startsWith(item.href + '/'));
                      const liveCount = badgeCounts?.[item.href] ?? item.badgeCount ?? 0;
                      const criticalItem = item.href.startsWith('/god-mode/');
                      const label = tDynamic(item.labelKey);
                      const accessibleLabel = liveCount > 0
                        ? label + ', ' + liveCount + ' টি অপেক্ষমাণ'
                        : label;

                      return (
                        <li className={styles.navEntry} key={item.href}>
                          <Link
                            href={item.href}
                            className={[
                              styles.navLink,
                              isActive ? styles.navLinkActive : '',
                              criticalItem ? styles.navLinkCritical : '',
                            ].filter(Boolean).join(' ')}
                            aria-label={accessibleLabel}
                            aria-current={isActive ? 'page' : undefined}
                            title={accessibleLabel}
                            onClick={() => setMobileNavigationOpen(false)}
                          >
                            <span className={styles.navIcon} aria-hidden="true">
                              <Icon size={18} strokeWidth={1.9} />
                            </span>
                            <span className={styles.navLabel}>{label}</span>
                            {liveCount > 0 && (
                              <span className={styles.navBadge} aria-hidden="true">
                                {liveCount > 99 ? '99+' : liveCount}
                              </span>
                            )}
                            {isActive && <span className={styles.activeIndicator} aria-hidden="true" />}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </nav>

          <footer className={styles.sidebarFooter}>
            <div className={styles.modeControlWrap} ref={modeMenuRef}>
              {modeMenuOpen && (
                <div className={styles.modeMenu} aria-label="সাইডবারের ধরন" role="group">
                  <div className={styles.modeMenuTitle}>সাইডবারের ধরন</div>
                  {MODE_OPTIONS.map((option) => {
                    const selected = mode === option.value;
                    return (
                      <button
                        type="button"
                        key={option.value}
                        className={styles.modeOption + (selected ? ' ' + styles.modeOptionActive : '')}
                        aria-pressed={selected}
                        onClick={() => chooseMode(option.value)}
                      >
                        <span className={styles.modeOptionText}>
                          <strong>{option.label}</strong>
                          <small>{option.description}</small>
                        </span>
                        {selected && <Check size={16} aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                className={styles.modeControl}
                aria-label="সাইডবার ডিসপ্লে সেটিংস"
                aria-expanded={modeMenuOpen}
                onClick={() => setModeMenuOpen((open) => !open)}
              >
                <Settings size={17} aria-hidden="true" />
                <span className={styles.modeControlLabel}>ডিসপ্লে সেটিংস</span>
                <ChevronDown className={styles.modeControlMore} size={15} aria-hidden="true" />
              </button>
            </div>
          </footer>
        </div>
      </aside>
    </>
  );
}
