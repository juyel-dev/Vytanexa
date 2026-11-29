'use client';

import { useEffect, useState } from 'react';

export type AnnouncementLayout = { top: number; height: number };

/**
 * Finds the Home install slot (portal target) and measures the announcement
 * strip it may overlay.
 *
 * Observation is deliberately narrow: once the Home root exists we watch only
 * that subtree (child list) plus a ResizeObserver on the strip, and coalesce
 * every change into one measurement per animation frame. Before the root has
 * mounted we watch the body just until it appears. Nothing here runs on other
 * routes, and nothing reacts to attribute changes or scrolling.
 */
export function useHomeInstallSlot(pathname: string) {
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const [layout, setLayout] = useState<AnnouncementLayout | null>(null);

  useEffect(() => {
    if (pathname !== '/') {
      setPortalTarget(null);
      setLayout(null);
      return;
    }

    let frame = 0;
    let mutationObserver: MutationObserver | null = null;
    let observedRoot: Element | null = null;
    let observedBanner: Element | null = null;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => schedule()) : null;

    function measure() {
      frame = 0;
      const slot = document.querySelector<HTMLElement>('[data-home-install-slot]');
      const root = slot?.parentElement ?? null;
      const banner = root?.querySelector<HTMLElement>('[data-home-announcement-banner]') ?? null;

      setPortalTarget((previous) => (previous === slot ? previous : slot));
      if (banner) {
        const next = { top: banner.offsetTop, height: banner.offsetHeight };
        setLayout((previous) =>
          previous && previous.top === next.top && previous.height === next.height ? previous : next
        );
      } else {
        setLayout(null);
      }

      if (banner !== observedBanner) {
        resizeObserver?.disconnect();
        observedBanner = banner;
        if (banner) resizeObserver?.observe(banner);
      }
      attach(root);
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }

    /** Observe the Home root once it exists; until then watch the body for it. */
    function attach(root: Element | null) {
      if (root === observedRoot && mutationObserver) return;
      mutationObserver?.disconnect();
      observedRoot = root;
      mutationObserver = new MutationObserver(schedule);
      mutationObserver.observe(root ?? document.body, { childList: true, subtree: true });
    }

    measure();
    window.addEventListener('resize', schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [pathname]);

  return { portalTarget, layout };
}
