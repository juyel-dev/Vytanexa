import type { ReactNode } from 'react';
import type { AnnouncementLayout } from './useHomeInstallSlot';

/**
 * Where the install ribbon renders on Home (inside the portal slot):
 * - announcement strip present: overlaid at the strip's exact position for the
 *   ribbon's lifetime (product decision: a 15 s cover is acceptable);
 * - no strip: a normal-flow row after the hero that grows and collapses smoothly.
 */
export function HomeRibbonSlot({
  layout,
  isOpen,
  children,
}: {
  layout: AnnouncementLayout | null;
  isOpen: boolean;
  children: ReactNode;
}) {
  if (layout) {
    return (
      <div
        className="pointer-events-none absolute inset-x-0 z-toast flex items-center justify-center"
        style={{ top: layout.top, height: layout.height }}
      >
        <div className="pointer-events-auto w-full">{children}</div>
      </div>
    );
  }
  return (
    <div
      className={'grid overflow-hidden ' + (isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}
      style={{ transition: 'grid-template-rows 360ms cubic-bezier(0.2, 0.75, 0.2, 1)' }}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="py-1">{children}</div>
      </div>
    </div>
  );
}
