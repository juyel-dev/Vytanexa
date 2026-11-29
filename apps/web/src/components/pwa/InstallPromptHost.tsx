'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useT } from '@vytanexa/i18n/client';
import { useUiStore } from '@/stores/ui-store';
import { isStandalone } from '@/lib/pwa';
import {
  beginVisit,
  CONFIRM_TOTAL_MS,
  initialNudgeState,
  isDue,
  isNewVisit,
  parseNudgeState,
  recordLater,
  RIBBON_AUTO_HIDE_MS,
  stateFromLegacyDismissal,
  type NudgeState,
} from '@/lib/install-nudge';
import { InstallStepsSheet } from './InstallStepsSheet';
import { InstallConfirmRibbon, InstallRibbon } from './InstallRibbon';
import { useInstall } from './useInstall';

const STATE_KEY = 'vytanexa_install_nudge_v2';
const LEGACY_DISMISS_KEY = 'vytanexa_pwa_banner_dismissed'; // old Home banner
const SESSION_KEY = 'vytanexa_install_session'; // sessionStorage: this visit already counted
const ENGAGED_KEY = 'vytanexa_install_engaged'; // sessionStorage: active seconds this visit
const SHOWN_KEY = 'vytanexa_install_shown'; // sessionStorage: ribbon already offered this visit

type Phase = 'idle' | 'full' | 'confirm';

function saveState(s: NudgeState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(s));
  } catch {
    /* storage blocked: the schedule just won't persist */
  }
}

/**
 * Install prompt, drawn as a black torn-edge ribbon at the top of the screen.
 *
 *  - "full": ribbon with Install / Later (3 min into visit 1, 2 min into
 *    visit 2, then on the back-off schedule — see lib/install-nudge.ts).
 *  - "confirm": after Later, a 1.5 s button-less ribbon that says where the
 *    install option lives (Footer and More).
 *
 * Never shown when already installed, when the browser can't install, on the
 * emergency screens, while an app-update prompt or a dialog is open.
 */
export function InstallPromptHost() {
  const t = useT('pwa.ribbon');
  const pathname = usePathname();
  const updateAvailable = useUiStore((s) => s.updateAvailable);
  const { canInstall, install, stepsOpen, closeSteps } = useInstall();
  const [phase, setPhase] = useState<Phase>('idle');

  const stateRef = useRef<NudgeState | null>(null);
  const engagedRef = useRef(0);
  const shownRef = useRef(false);
  const hiddenAtRef = useRef<number | null>(null);

  const onEmergency = pathname?.startsWith('/emergency') ?? false;
  const blocked = updateAvailable || onEmergency || stepsOpen;
  const liveRef = useRef({ canInstall, blocked });
  liveRef.current = { canInstall, blocked };

  // Count visits and active time, and decide when the ribbon is due.
  useEffect(() => {
    if (isStandalone()) return;

    const startVisit = (s: NudgeState): NudgeState => {
      const next = beginVisit(s);
      saveState(next);
      sessionStorage.setItem(SESSION_KEY, '1');
      sessionStorage.removeItem(ENGAGED_KEY);
      sessionStorage.removeItem(SHOWN_KEY);
      engagedRef.current = 0;
      shownRef.current = false;
      return next;
    };

    try {
      let s = parseNudgeState(localStorage.getItem(STATE_KEY));
      if (!s) {
        s = localStorage.getItem(LEGACY_DISMISS_KEY)
          ? stateFromLegacyDismissal(Date.now())
          : initialNudgeState();
      }
      if (isNewVisit(sessionStorage.getItem(SESSION_KEY) === '1', 0) || s.visits < 1) {
        s = startVisit(s);
      } else {
        engagedRef.current = Number(sessionStorage.getItem(ENGAGED_KEY) ?? '0') || 0;
        shownRef.current = sessionStorage.getItem(SHOWN_KEY) === '1';
      }
      stateRef.current = s;
    } catch {
      return; // storage blocked: we can't count visits, so don't nag
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        return;
      }
      const hiddenFor = hiddenAtRef.current === null ? 0 : Date.now() - hiddenAtRef.current;
      hiddenAtRef.current = null;
      if (stateRef.current && isNewVisit(true, hiddenFor)) {
        stateRef.current = startVisit(stateRef.current);
      }
    };

    const tick = () => {
      if (document.visibilityState !== 'visible') return;
      const s = stateRef.current;
      if (!s) return;
      engagedRef.current += 1;
      try {
        sessionStorage.setItem(ENGAGED_KEY, String(engagedRef.current));
      } catch {
        /* ignore */
      }
      const live = liveRef.current;
      if (shownRef.current || live.blocked || !live.canInstall) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (!isDue(s, Date.now(), engagedRef.current)) return;

      shownRef.current = true;
      try {
        sessionStorage.setItem(SHOWN_KEY, '1');
      } catch {
        /* ignore */
      }
      setPhase('full');
    };

    document.addEventListener('visibilitychange', onVisibility);
    const id = setInterval(tick, 1000);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(id);
    };
  }, []);

  const decline = useCallback(() => {
    const s = stateRef.current;
    if (!s) return;
    const next = recordLater(s, Date.now());
    stateRef.current = next;
    saveState(next);
  }, []);

  // Something more important took over while the ribbon was up: step aside
  // without counting it as a decline, and allow it to come back this visit.
  useEffect(() => {
    if (blocked && phase === 'full') {
      setPhase('idle');
      shownRef.current = false;
      try {
        sessionStorage.removeItem(SHOWN_KEY);
      } catch {
        /* ignore */
      }
    }
  }, [blocked, phase]);

  // An unanswered ribbon hides itself and counts as "Later" (silently).
  useEffect(() => {
    if (phase !== 'full') return;
    const id = setTimeout(() => {
      decline();
      setPhase('idle');
    }, RIBBON_AUTO_HIDE_MS);
    return () => clearTimeout(id);
  }, [phase, decline]);

  useEffect(() => {
    if (phase !== 'confirm') return;
    const id = setTimeout(() => setPhase('idle'), CONFIRM_TOTAL_MS);
    return () => clearTimeout(id);
  }, [phase]);

  const onLater = () => {
    decline();
    setPhase('confirm');
  };

  const onInstall = async () => {
    setPhase('idle');
    const result = await install();
    // Accepted: the browser fires `appinstalled`. Anything else = not now.
    if (result !== 'accepted') decline();
  };

  return (
    <>
      {phase !== 'idle' && (
        <div className="pointer-events-none fixed inset-x-0 top-[calc(theme(spacing.topbar)+env(safe-area-inset-top)+6px)] z-toast flex justify-center">
          {phase === 'full' ? (
            <div
              role="region"
              aria-label={t('title')}
              className="pointer-events-auto w-full max-w-[480px] motion-safe:animate-ribbon-in"
            >
              <InstallRibbon
                title={t('title')}
                installLabel={t('install')}
                laterLabel={t('later')}
                onInstall={onInstall}
                onLater={onLater}
              />
            </div>
          ) : (
            <div role="status" className="w-full max-w-[480px] motion-safe:animate-ribbon-flash">
              <InstallConfirmRibbon text={t('reminder')} />
            </div>
          )}
        </div>
      )}
      <InstallStepsSheet open={stepsOpen} onClose={closeSteps} />
    </>
  );
}
