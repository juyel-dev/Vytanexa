'use client';

import { useCallback, useEffect, useState } from 'react';
import { useUiStore } from '@/stores/ui-store';
import { isIos, isStandalone } from '@/lib/pwa';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

/**
 * - accepted: browser installed it
 * - dismissed: user closed the browser's install dialog (the event is now used up)
 * - ios: no install API on iPhone/iPad; the caller shows the "Add to Home Screen" steps
 * - unavailable: nothing to do (no captured prompt, not iOS)
 */
export type InstallResult = 'accepted' | 'dismissed' | 'ios' | 'unavailable';

/**
 * One place that knows whether Vytanexa can be installed right now and how to
 * do it. Used by the install ribbon, the Footer button and the More row.
 */
export function useInstall() {
  const deferredPrompt = useUiStore((s) => s.deferredPrompt);
  const setDeferredPrompt = useUiStore((s) => s.setDeferredPrompt);
  const isInstalled = useUiStore((s) => s.isInstalled);
  const [ios, setIos] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);

  useEffect(() => {
    setIos(isIos() && !isStandalone());
  }, []);

  const canInstall = !isInstalled && (!!deferredPrompt || ios);

  const install = useCallback(async (): Promise<InstallResult> => {
    if (deferredPrompt) {
      const evt = deferredPrompt as BeforeInstallPromptEvent;
      try {
        await evt.prompt();
        const choice = await evt.userChoice;
        return choice.outcome;
      } catch {
        return 'dismissed';
      } finally {
        setDeferredPrompt(null); // the event can only be used once
      }
    }
    if (ios) {
      setStepsOpen(true);
      return 'ios';
    }
    return 'unavailable';
  }, [deferredPrompt, ios, setDeferredPrompt]);

  const closeSteps = useCallback(() => setStepsOpen(false), []);

  return { canInstall, install, stepsOpen, closeSteps };
}
