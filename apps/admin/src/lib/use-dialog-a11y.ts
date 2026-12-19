'use client';

import { useEffect, useRef, type RefObject } from 'react';
import {
  FOCUSABLE_SELECTOR,
  acquireScrollLock,
  inertBackground,
  isTopDialog,
  nextFocusIndex,
  pushDialog,
  releaseScrollLock,
  removeDialog,
  restoreBackground,
  type DialogNode,
} from './dialog-a11y';

function focusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0,
  );
}

/**
 * Shared dialog accessibility behaviour (issue #254, audit P2 isolation):
 * on open, remember the trigger, lock body scroll, inert everything outside
 * the panel, and move focus into it (first focusable element, or
 * `initialFocus` when given). While open, Escape closes, Tab is trapped,
 * and any focus that lands outside (mouse, programmatic) is redirected back
 * inside — but only for the topmost dialog when dialogs stack. On
 * close/unmount, un-inert, restore scroll and return focus to the trigger.
 * Pair with role="dialog" aria-modal and labelledby/describedby on the
 * panel element passed as `ref`.
 */
export function useDialogA11y(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  onClose: () => void,
  options?: { initialFocus?: () => void },
) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const initialFocusRef = useRef(options?.initialFocus);
  initialFocusRef.current = options?.initialFocus;

  useEffect(() => {
    if (!open) return;
    const container = ref.current;
    if (!container) return;

    const id = Symbol('dialog');
    pushDialog(id);
    acquireScrollLock();
    // Isolate from the overlay wrapper (the panel's parent), not the panel
    // itself: the backdrop is the panel's sibling inside that wrapper and
    // stays interactive (click-to-close), while everything outside the
    // wrapper — sidebar, topbar, page — goes inert (audit residual P2).
    // Focus trapping below still scopes to the panel.
    const isolationRoot = (
      container.parentElement && container.parentElement !== document.body
        ? container.parentElement
        : container
    ) as unknown as DialogNode;
    const inerted = inertBackground(isolationRoot);
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    let lastInside: HTMLElement | null = null;

    if (initialFocusRef.current) {
      initialFocusRef.current();
    } else {
      const first = focusableElements(container)[0] ?? container;
      first.focus();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isTopDialog(id)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusableElements(container);
      const current = items.indexOf(document.activeElement as HTMLElement);
      const next = nextFocusIndex(current, e.shiftKey, items.length);
      if (next !== null && items[next]) {
        e.preventDefault();
        items[next].focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);

    // Background isolation backstop (audit P2): Tab trapping alone cannot
    // stop mouse/programmatic focus from landing outside the panel. Track
    // the last focused element inside; redirect any outside focusin back.
    const onFocusIn = (e: FocusEvent) => {
      if (!isTopDialog(id)) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (!target) return;
      if (container.contains(target)) {
        lastInside = target;
        return;
      }
      const dest =
        lastInside && lastInside.isConnected && container.contains(lastInside)
          ? lastInside
          : (focusableElements(container)[0] ?? container);
      dest.focus();
    };
    document.addEventListener('focusin', onFocusIn, true);

    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocusIn, true);
      restoreBackground(inerted);
      removeDialog(id);
      releaseScrollLock();
      // Return focus to the trigger — unless it was inside this panel
      // (can happen with a remount) or has left the document since.
      if (trigger && trigger.isConnected && !container.contains(trigger)) {
        trigger.focus();
      }
    };
  }, [open, ref]);
}
