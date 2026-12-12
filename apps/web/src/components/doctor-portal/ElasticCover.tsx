'use client';

import { useEffect, useRef, type ReactNode } from 'react';

const SPRING = 'transform 0.45s cubic-bezier(0.2, 1.45, 0.4, 1), border-radius 0.45s cubic-bezier(0.2, 1.45, 0.4, 1)';

/**
 * The profile cover. Scrolling away from the top, or dragging the cover down, bulges its lower edge;
 * letting go springs it back. The deformation is written straight to the element inside
 * requestAnimationFrame, so a scroll frame never re-renders React. Disabled under prefers-reduced-motion.
 */
export function ElasticCover({ children, className }: { children: ReactNode; className: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let scrollPull = 0;
    let dragPull = 0;
    let dragStart: number | null = null;
    let frame = 0;
    let idle = 0;

    const apply = () => {
      frame = 0;
      const pull = motion.matches ? 0 : Math.max(dragPull, scrollPull);
      if (pull < 0.01) {
        el.style.transform = '';
        el.style.borderRadius = '';
        return;
      }
      el.style.transform = `scaleY(${1 + pull / 260})`;
      el.style.borderRadius = `24px 24px ${24 + pull * 0.7}px ${24 + pull * 0.7}px`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };

    const onScroll = () => {
      scrollPull = Math.min(160, window.scrollY) * 0.3;
      el.style.transition = 'none';
      schedule();
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        el.style.transition = SPRING;
      }, 140);
    };
    const onDown = (e: PointerEvent) => {
      if (motion.matches) return;
      dragStart = e.clientY;
      el.style.transition = 'none';
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Pointer capture only improves the drag; it is not required.
      }
    };
    const onMove = (e: PointerEvent) => {
      if (dragStart === null) return;
      const dy = e.clientY - dragStart;
      dragPull = dy <= 0 ? 0 : Math.min(56, dy * 0.45);
      schedule();
    };
    const onEnd = () => {
      if (dragStart === null) return;
      dragStart = null;
      dragPull = 0;
      el.style.transition = SPRING;
      schedule();
    };

    el.style.transition = SPRING;
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onEnd);
    el.addEventListener('pointercancel', onEnd);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.clearTimeout(idle);
      window.removeEventListener('scroll', onScroll);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onEnd);
      el.removeEventListener('pointercancel', onEnd);
    };
  }, []);

  return (
    <div ref={ref} aria-hidden className={className + ' origin-top will-change-transform'}>
      {children}
    </div>
  );
}
