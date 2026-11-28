'use client';

import { Download } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { useUiStore } from '@/stores/ui-store';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

/**
 * Footer "Install app" button. Only rendered when the browser actually offers
 * an install prompt (Chromium/Android/desktop) and the app isn't installed yet,
 * so it never shows a dead button. iOS keeps using the dedicated install banner.
 */
export function FooterInstallButton() {
  const t = useT('footer');
  const deferredPrompt = useUiStore((s) => s.deferredPrompt);
  const setDeferredPrompt = useUiStore((s) => s.setDeferredPrompt);
  const isInstalled = useUiStore((s) => s.isInstalled);

  if (!deferredPrompt || isInstalled) return null;

  const install = async () => {
    const evt = deferredPrompt as BeforeInstallPromptEvent;
    try {
      await evt.prompt();
      await evt.userChoice;
    } catch {
      // prompt already used or blocked — nothing to recover
    } finally {
      setDeferredPrompt(null); // the event can only be used once
    }
  };

  return (
    <button
      type="button"
      onClick={install}
      className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 text-[13px] font-semibold text-neutral-700 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
    >
      <Download className="h-4 w-4" aria-hidden />
      {t('installApp')}
    </button>
  );
}
