'use client';

import { createPortal } from 'react-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';
import { useUiStore } from '@/stores/ui-store';
import { isStandalone } from '@/lib/pwa';
import {
  ACTIVE_SECONDS_REQUIRED,
  MEANINGFUL_ROUTE_SECONDS,
  RIBBON_AUTO_HIDE_MS,
  VISIT_GAP_MS,
  addActiveSecond,
  beginVisit,
  isDue,
  markInstalled,
  parseNudgeState,
  recordExplicitDecline,
  recordIgnoredImpression,
  recordMeaningfulVisit,
  recordPromptShown,
} from '@/lib/install-nudge';
import {
  INSTALL_NUDGE_STORAGE_KEY,
  readInstallNudgeState,
  recordInstallSuccess,
  writeInstallNudgeState,
} from '@/lib/install-nudge-storage';
import { InstallStepsSheet } from './InstallStepsSheet';
import { InstallConfirmRibbon, InstallRibbon } from './InstallRibbon';
import { useInstall } from './useInstall';

const PROMPT_LEASE_KEY = 'vytanexa_install_prompt_lease_v3';
const CHANNEL_NAME = 'vytanexa-install-prompt-v3';
const LEASE_MS = 25_000;
const LEASE_RENEW_MS = 5_000;
const QUIET_MS = 8_000;
type Phase = 'hidden' | 'entering' | 'visible' | 'confirm' | 'leaving';

type PromptLease = { token: string; expiresAt: number };

function makeId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
}

function readLease(): PromptLease | null {
  try {
    const raw = localStorage.getItem(PROMPT_LEASE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PromptLease>;
    if (typeof value.token !== 'string' || typeof value.expiresAt !== 'number') return null;
    return { token: value.token, expiresAt: value.expiresAt };
  } catch {
    return null;
  }
}

function isMeaningfulRoute(pathname: string): boolean {
  return pathname === '/search' ||
    pathname === '/doctors' ||
    pathname.startsWith('/doctors/') ||
    pathname === '/hospitals' ||
    pathname.startsWith('/hospitals/');
}

function hasBlockingDialog(): boolean {
  return !!document.querySelector('[role="dialog"][aria-modal="true"], [role="dialog"]');
}

function isFormFocused(): boolean {
  const active = document.activeElement;
  return active instanceof HTMLElement &&
    (active.matches('input, textarea, select, [contenteditable="true"]'));
}

export function InstallPromptHost() {
  const t = useT('pwa.ribbon');
  const pathname = usePathname();
  const updateAvailable = useUiStore((s) => s.updateAvailable);
  const isInstalled = useUiStore((s) => s.isInstalled);
  const { canInstall, install, stepsOpen, closeSteps } = useInstall();

  const [phase, setPhase] = useState<Phase>('hidden');
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const [announcementLayout, setAnnouncementLayout] = useState<{
    top: number;
    height: number;
  } | null>(null);

  const stateRef = useRef(readInstallNudgeState());
  const phaseRef = useRef<Phase>('hidden');
  const tabIdRef = useRef(makeId());
  const channelRef = useRef<BroadcastChannel | null>(null);
  const requestPendingRef = useRef(false);
  const activeRouteSecondsRef = useRef(0);
  const currentRouteRef = useRef(pathname);
  const lastPersistAtRef = useRef(0);
  const userActiveUntilRef = useRef(0);
  const liveRef = useRef({ pathname, updateAvailable, isInstalled, canInstall, stepsOpen });
  liveRef.current = { pathname, updateAvailable, isInstalled, canInstall, stepsOpen };

  const setPhaseSafe = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const releaseLease = useCallback(() => {
    try {
      const current = readLease();
      if (current?.token === tabIdRef.current) localStorage.removeItem(PROMPT_LEASE_KEY);
      channelRef.current?.postMessage({ type: 'released', token: tabIdRef.current });
    } catch {
      // Ignore unavailable storage/channel.
    }
  }, []);

  const writeState = useCallback((next: typeof stateRef.current) => {
    stateRef.current = next;
    writeInstallNudgeState(next);
    channelRef.current?.postMessage({ type: 'state-updated', token: tabIdRef.current });
  }, []);

  const suspendWithoutOutcome = useCallback(() => {
    const phaseNow = phaseRef.current;
    if (phaseNow === 'hidden' || phaseNow === 'leaving' || phaseNow === 'confirm') return;
    const current = stateRef.current;
    if (current.currentVisitId && current.lastPromptVisitId === current.currentVisitId) {
      writeState({ ...current, lastPromptVisitId: null });
    }
    setPhaseSafe('leaving');
  }, [setPhaseSafe, writeState]);

  const recordIgnoredAndClose = useCallback(() => {
    if (phaseRef.current !== 'visible' && phaseRef.current !== 'entering') return;
    writeState(recordIgnoredImpression(stateRef.current, Date.now()));
    setPhaseSafe('leaving');
  }, [setPhaseSafe, writeState]);

  const recordLaterAndConfirm = useCallback(() => {
    if (phaseRef.current !== 'visible') return;
    writeState(recordExplicitDecline(stateRef.current, Date.now()));
    setPhaseSafe('confirm');
  }, [setPhaseSafe, writeState]);

  // Keep the engine active across the app so meaningful visits and active time
  // are counted on discovery screens; the actual automatic ribbon is shown on Home.
  useEffect(() => {
    if (isStandalone()) {
      writeState(markInstalled(readInstallNudgeState()));
      return;
    }

    const tabId = tabIdRef.current;
    let state = readInstallNudgeState();
    const now = Date.now();
    if (!state.currentVisitId || state.lastActivityAt === null || now - state.lastActivityAt > VISIT_GAP_MS) {
      state = beginVisit(state, makeId(), now);
    }

    const oldLease = readLease();
    if (
      oldLease &&
      oldLease.expiresAt <= now &&
      state.lastPromptAt !== null &&
      now - state.lastPromptAt < 2 * 60 * 1000
    ) {
      state = recordIgnoredImpression(state, now);
    }
    stateRef.current = state;
    writeInstallNudgeState(state);

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event: MessageEvent<{ type?: string; token?: string }>) => {
        if (event.data?.token === tabId) return;
        if (event.data?.type === 'prompt-shown') {
          const latest = readInstallNudgeState();
          stateRef.current = latest;
          if (phaseRef.current !== 'hidden') setPhaseSafe('hidden');
        } else if (event.data?.type === 'state-updated') {
          stateRef.current = readInstallNudgeState();
        }
      };
    }

    const syncNudgeState = () => {
      stateRef.current = readInstallNudgeState();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === INSTALL_NUDGE_STORAGE_KEY && event.newValue) {
        const next = parseNudgeState(event.newValue);
        if (next) {
          stateRef.current = next;
          if (next.lastPromptVisitId === next.currentVisitId && phaseRef.current !== 'hidden') {
            const lease = readLease();
            if (lease?.token !== tabId) setPhaseSafe('hidden');
          }
        }
      }
      if (event.key === PROMPT_LEASE_KEY) {
        const lease = readLease();
        if (lease && lease.token !== tabId && lease.expiresAt > Date.now() && phaseRef.current !== 'hidden') {
          setPhaseSafe('hidden');
        }
      }
    };

    const markUserInteraction = (event: Event) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('[data-install-ribbon]')) return;
      userActiveUntilRef.current = Date.now() + QUIET_MS;
      // A prompt already on screen should step aside as soon as the user
      // resumes interacting with the page; this is not a decline.
      if (phaseRef.current === 'visible' || phaseRef.current === 'entering') {
        suspendWithoutOutcome();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (phaseRef.current === 'visible' || phaseRef.current === 'entering') recordIgnoredAndClose();
        return;
      }
      const latest = readInstallNudgeState();
      const resumedAt = Date.now();
      if (latest.lastActivityAt === null || resumedAt - latest.lastActivityAt > VISIT_GAP_MS) {
        const next = beginVisit(latest, makeId(), resumedAt);
        writeState(next);
        activeRouteSecondsRef.current = 0;
      }
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener('vytanexa:install-nudge-state', syncNudgeState);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('pointerdown', markUserInteraction, true);
    document.addEventListener('keydown', markUserInteraction, true);
    document.addEventListener('input', markUserInteraction, true);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('vytanexa:install-nudge-state', syncNudgeState);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('pointerdown', markUserInteraction, true);
      document.removeEventListener('keydown', markUserInteraction, true);
      document.removeEventListener('input', markUserInteraction, true);
      channelRef.current?.close();
      channelRef.current = null;
      releaseLease();
    };
  }, [recordIgnoredAndClose, releaseLease, setPhaseSafe, suspendWithoutOutcome, writeState]);

  // Discover the Home portal slot and the notification strip. The slot is
  // overlaid at the announcement's exact position when that strip exists.
  useEffect(() => {
    if (pathname !== '/') {
      setPortalTarget(null);
      setAnnouncementLayout(null);
      return;
    }

    const sync = () => {
      const slot = document.querySelector<HTMLElement>('[data-home-install-slot]');
      const root = slot?.parentElement;
      const banner = root?.querySelector<HTMLElement>('[data-home-announcement-banner]');
      setPortalTarget((previous) => previous === slot ? previous : slot);
      if (banner) {
        const next = { top: banner.offsetTop, height: banner.offsetHeight };
        setAnnouncementLayout((previous) =>
          previous && previous.top === next.top && previous.height === next.height ? previous : next
        );
      } else {
        setAnnouncementLayout(null);
      }
    };

    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', sync);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, [pathname]);

  // Track coarse active time and one meaningful visit per discovery session.
  useEffect(() => {
    if (currentRouteRef.current !== pathname) {
      currentRouteRef.current = pathname;
      activeRouteSecondsRef.current = 0;
    }

    const tick = async () => {
      if (document.visibilityState !== 'visible') return;

      const now = Date.now();
      let state = stateRef.current;
      if (!state.currentVisitId || state.lastActivityAt === null || now - state.lastActivityAt > VISIT_GAP_MS) {
        state = beginVisit(state, makeId(), now);
        activeRouteSecondsRef.current = 0;
      }
      state = addActiveSecond(state, now);
      activeRouteSecondsRef.current += 1;

      if (isMeaningfulRoute(pathname) && activeRouteSecondsRef.current >= MEANINGFUL_ROUTE_SECONDS) {
        state = recordMeaningfulVisit(state, state.currentVisitId!);
      }

      stateRef.current = state;
      if (now - lastPersistAtRef.current >= 5_000) {
        writeInstallNudgeState(state);
        lastPersistAtRef.current = now;
      }

      if (pathname !== '/' || !liveRef.current.canInstall || liveRef.current.isInstalled) return;
      if (phaseRef.current !== 'hidden' || requestPendingRef.current) return;
      if (liveRef.current.updateAvailable || liveRef.current.stepsOpen) return;
      if (hasBlockingDialog() || isFormFocused() || now < userActiveUntilRef.current) return;
      if (!isDue(state, now, state.currentVisitId!)) return;

      requestPendingRef.current = true;
      try {
        const existing = readLease();
        if (existing && existing.expiresAt > Date.now() && existing.token !== tabIdRef.current) return;

        // A short stagger plus read-after-write avoids two visible tabs claiming
        // the same localStorage lease at the same moment.
        await new Promise((resolve) => setTimeout(resolve, 40 + Math.random() * 60));
        const recheck = readLease();
        if (recheck && recheck.expiresAt > Date.now() && recheck.token !== tabIdRef.current) return;

        localStorage.setItem(PROMPT_LEASE_KEY, JSON.stringify({
          token: tabIdRef.current,
          expiresAt: Date.now() + LEASE_MS,
        }));
        await new Promise((resolve) => setTimeout(resolve, 80));
        if (readLease()?.token !== tabIdRef.current) return;

        const latest = readInstallNudgeState();
        if (
          !liveRef.current.canInstall ||
          liveRef.current.isInstalled ||
          liveRef.current.updateAvailable ||
          liveRef.current.stepsOpen ||
          hasBlockingDialog() ||
          isFormFocused() ||
          !isDue(latest, Date.now(), latest.currentVisitId!)
        ) {
          releaseLease();
          return;
        }

        writeState(recordPromptShown(latest, latest.currentVisitId!, Date.now()));
        channelRef.current?.postMessage({ type: 'prompt-shown', token: tabIdRef.current });
        setPhaseSafe('entering');
      } catch {
        releaseLease();
      } finally {
        requestPendingRef.current = false;
      }
    };

    const timer = window.setInterval(() => void tick(), 1_000);
    return () => window.clearInterval(timer);
  }, [pathname, releaseLease, setPhaseSafe, writeState]);

  // Observe modal/dialog changes after the ribbon is already visible.
  useEffect(() => {
    const observer = new MutationObserver(() => {
      const blocked = pathname !== '/' ||
        liveRef.current.updateAvailable ||
        liveRef.current.stepsOpen ||
        hasBlockingDialog() ||
        isFormFocused();
      if (blocked) suspendWithoutOutcome();
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-hidden', 'aria-modal', 'class', 'open'] });
    return () => observer.disconnect();
  }, [pathname, suspendWithoutOutcome]);

  // Animate the entrance before starting the full 15-second visible window.
  useEffect(() => {
    if (phase !== 'entering') return;
    const timer = window.setTimeout(() => setPhaseSafe('visible'), 430);
    return () => window.clearTimeout(timer);
  }, [phase, setPhaseSafe]);

  useEffect(() => {
    if (phase !== 'visible') return;
    const timer = window.setTimeout(recordIgnoredAndClose, RIBBON_AUTO_HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [phase, recordIgnoredAndClose]);

  useEffect(() => {
    if (phase !== 'confirm') return;
    const timer = window.setTimeout(() => setPhaseSafe('leaving'), 1_500);
    return () => window.clearTimeout(timer);
  }, [phase, setPhaseSafe]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    const timer = window.setTimeout(() => {
      setPhaseSafe('hidden');
      releaseLease();
    }, 340);
    return () => window.clearTimeout(timer);
  }, [phase, releaseLease, setPhaseSafe]);

  // Renew the tab lease while the ribbon or its short confirmation is visible.
  useEffect(() => {
    if (phase === 'hidden' || phase === 'leaving') return;
    const timer = window.setInterval(() => {
      const lease = readLease();
      if (lease?.token !== tabIdRef.current) {
        setPhaseSafe('hidden');
        return;
      }
      try {
        localStorage.setItem(PROMPT_LEASE_KEY, JSON.stringify({
          token: tabIdRef.current,
          expiresAt: Date.now() + LEASE_MS,
        }));
      } catch {
        setPhaseSafe('hidden');
      }
    }, LEASE_RENEW_MS);
    return () => window.clearInterval(timer);
  }, [phase, setPhaseSafe]);

  useEffect(() => {
    if (pathname !== '/') {
      // Leaving Home while the ribbon is visible is an ignored impression,
      // not a decline. A real modal/update blocker is handled separately and
      // may allow the ribbon to return later in the same visit.
      recordIgnoredAndClose();
      return;
    }
    if (updateAvailable || isInstalled || stepsOpen) suspendWithoutOutcome();
  }, [updateAvailable, isInstalled, stepsOpen, pathname, recordIgnoredAndClose, suspendWithoutOutcome]);

  const handleLater = () => recordLaterAndConfirm();

  const handleInstall = async () => {
    setPhaseSafe('leaving');
    await install();
  };

  const isOpen = phase !== 'hidden';
  const ribbon = phase === 'confirm'
    ? <InstallConfirmRibbon text={t('reminder')} />
    : (
      <InstallRibbon
        title={t('title')}
        installLabel={t('install')}
        laterLabel={t('later')}
        onInstall={() => void handleInstall()}
        onLater={handleLater}
      />
    );

  const animatedRibbon = isOpen ? (
    <div
      className={
        'mx-auto w-full max-w-[480px] ' +
        (phase === 'leaving'
          ? 'motion-safe:animate-ribbon-retract'
          : phase === 'entering'
            ? 'motion-safe:animate-ribbon-drop'
            : phase === 'confirm'
              ? 'motion-safe:animate-ribbon-flash'
              : '')
      }
      role={phase === 'confirm' ? 'status' : 'region'}
      aria-label={phase === 'confirm' ? undefined : t('title')}
      aria-live={phase === 'confirm' ? 'polite' : undefined}
    >
      {ribbon}
    </div>
  ) : null;

  let portalContent: React.ReactNode = null;
  if (pathname === '/' && portalTarget) {
    portalContent = announcementLayout ? (
      <div
        className="pointer-events-none absolute inset-x-0 z-toast flex items-center justify-center"
        style={{ top: announcementLayout.top, height: announcementLayout.height }}
      >
        <div className="pointer-events-auto w-full">{animatedRibbon}</div>
      </div>
    ) : (
      <div
        className={'grid overflow-hidden ' + (isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}
        style={{ transition: 'grid-template-rows 360ms cubic-bezier(0.2, 0.75, 0.2, 1)' }}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="py-1">{animatedRibbon}</div>
        </div>
      </div>
    );
  }

  return (
    <>
      {portalTarget && portalContent ? createPortal(portalContent, portalTarget) : null}
      <InstallStepsSheet open={stepsOpen} onClose={closeSteps} />
    </>
  );
}
