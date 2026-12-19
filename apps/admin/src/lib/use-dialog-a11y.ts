'use client';

import { useEffect, useRef, type RefObject } from 'react';
import {
  FOCUSABLE_SELECTOR,
  acquireScrollLock,
  isTopDialog,
  nextFocusIndex,
  pushDialog,
  releaseScrollLock,
  removeDialog,
} from './dialog-a11y';

function focusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0,
  );
}

/**
 * Shared dialog accessibility behaviour (issue #254): on open, remember the
 * trigger, lock body scroll, and move focus into the panel (first focusable
 * element, or `initialFocus` when given). While open, Escape closes and Tab
 * is trapped inside the panel — but only for the topmost dialog when
 * dialogs stack. On close/unmount, restore scroll and return focus to the
 * trigger. Pair with role="dialog" aria-modal and labelledby/describedby
 * on the panel element passed as `ref`.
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
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;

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

    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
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
