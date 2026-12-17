'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';
import { ChevronDown, Circle, CheckCircle2, HeartPulse, PanelLeft } from 'lucide-react';
import { NAV_GROUPS } from '@/lib/nav-config';
import type { AppRole } from '@/lib/supabase/auth-verify';
import { useAdminShell } from './AdminShellContext';
import styles from './AdminShell.module.css';
import { getAdminNavIcon } from './nav-icons';

type SidebarMode = 'expanded' | 'compact' | 'hover';
const MODE_STORAGE_KEY = 'vytanexa-admin-sidebar-mode';
const GROUPS_STORAGE_KEY = 'vytanexa-admin-expanded-nav-groups';

const MODE_OPTIONS: Array<{ value: SidebarMode; label: string }> = [
  { value: 'expanded', label: 'Expanded' },
  { value: 'compact', label: 'Collapsed' },
  { value: 'hover', label: 'Expand on hover' },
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
  const [expandedGroupKeys, setExpandedGroupKeys] = useState<string[]>([]);
  const [groupsReady, setGroupsReady] = useState(false);
  const modeMenuRef = useRef<HTMLDivElement>(null);

  const visibleGroups = NAV_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.roles || item.roles.includes(session.role)),
    }))
    .filter((group) => group.items.length > 0);

  const expanded = mode === 'expanded' || (mode === 'hover' && (pointerInside || focusWithin));
  const activeGroupKey = visibleGroups.find((group) =>
    group.items.some((item) => pathname === item.href ||
      (item.href !== '/' && pathname.startsWith(item.href + '/'))),
  )?.labelKey;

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
    let storedGroups: string[] | null = null;
    try {
      const raw = window.localStorage.getItem(GROUPS_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.every((key) => typeof key === 'string')) {
          storedGroups = parsed;
        }
      }
    } catch {
      // Invalid or unavailable local storage falls back to the active section.
    }
    setExpandedGroupKeys(storedGroups ?? (activeGroupKey ? [activeGroupKey] : []));
    setGroupsReady(true);
  }, [activeGroupKey]);

  useEffect(() => {
    if (!groupsReady || !activeGroupKey) return;
    setExpandedGroupKeys((current) =>
      current.includes(activeGroupKey) ? current : [...current, activeGroupKey],
    );
  }, [activeGroupKey, groupsReady]);

  useEffect(() => {
    if (!groupsReady) return;
    try {
      window.localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(expandedGroupKeys));
    } catch {
      // Group expansion remains usable for this session when storage is blocked.
    }
  }, [expandedGroupKeys, groupsReady]);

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
    setFocusWithin(nextMode === 'hover');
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
              <span className={styles.brandCaption}>অ্যাডমিন প্যানেল</span>
            </div>
            <span className={styles.brandSignal} aria-hidden="true" />
          </div>

          <nav className={styles.navigation} aria-label="অ্যাডমিন পেজ">
            {visibleGroups.map((group) => {
              const criticalGroup = group.labelKey === 'nav.godMode';
              return (
                <section
                  className={styles.navGroup + (criticalGroup ? ' ' + styles.navGroupCritical : '')}
                  key={group.labelKey}
                  data-group-open={expandedGroupKeys.includes(group.labelKey) ? 'true' : 'false'}
                  data-collapsible={group.items.length > 1 ? 'true' : 'false'}
                  aria-label={tDynamic(group.labelKey)}
                >
                  {group.items.length > 1 && (
                    <button
                      type="button"
                      className={styles.groupToggle}
                      aria-expanded={expandedGroupKeys.includes(group.labelKey)}
                      aria-controls={'admin-nav-' + group.labelKey.replace(/[^a-z0-9-]/gi, '-')}
                      onClick={() => {
                        setExpandedGroupKeys((current) => current.includes(group.labelKey)
                          ? current.filter((key) => key !== group.labelKey)
                          : [...current, group.labelKey]);
                      }}
                    >
                      <span className={styles.groupLabel + (criticalGroup ? ' ' + styles.groupLabelCritical : '')}>
                        <span>{tDynamic(group.labelKey)}</span>
                        <span className={styles.groupRule} aria-hidden="true" />
                      </span>
                      <ChevronDown className={styles.groupToggleIcon} size={14} aria-hidden="true" />
                    </button>
                  )}
                  <ul
                    className={styles.navList}
                    id={'admin-nav-' + group.labelKey.replace(/[^a-z0-9-]/gi, '-')}
                  >
                    {group.items.map((item) => {
                      const Icon = getAdminNavIcon(item.icon);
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
                  <div className={styles.modeMenuTitle}>Sidebar control</div>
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
                        <span className={styles.modeOptionRadio} aria-hidden="true">
                          {selected ? <CheckCircle2 size={17} /> : <Circle size={17} />}
                        </span>
                        <strong>{option.label}</strong>
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                className={styles.modeControl}
                aria-label="Sidebar control"
                aria-expanded={modeMenuOpen}
                onClick={() => setModeMenuOpen((open) => !open)}
              >
                <PanelLeft size={18} strokeWidth={1.8} aria-hidden="true" />
                <span className={styles.modeControlLabel}>Sidebar control</span>
              </button>
            </div>
          </footer>
        </div>
      </aside>
    </>
  );
}
