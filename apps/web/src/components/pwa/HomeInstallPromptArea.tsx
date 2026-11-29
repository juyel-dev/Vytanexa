import type { ReactNode } from 'react';

/**
 * Stable portal target at the start of Home's section stack. The global
 * install engine portals here so it can cover the notification banner or
 * occupy normal flow when no announcement is visible.
 */
export function HomeInstallPromptArea({ children }: { children: ReactNode }) {
  return (
    <div data-home-install-root className="relative">
      <div data-home-install-slot aria-hidden="true" />
      {children}
    </div>
  );
}
