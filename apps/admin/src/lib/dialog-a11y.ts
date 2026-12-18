/**
 * Pure helpers for dialog accessibility (issue #254): focus-trap cycling,
 * a topmost-dialog stack (only the top dialog answers Escape/Tab), and a
 * ref-counted body scroll lock. Kept DOM-free except the scroll lock, which
 * no-ops outside a browser so the logic is unit-testable in node.
 */

export const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Given the index of the currently focused element within the focusable
 * list (-1 when focus is outside it), decide where Tab should go.
 * Returns null when the browser should move focus naturally.
 */
export function nextFocusIndex(currentIndex: number, shiftKey: boolean, count: number): number | null {
  if (count <= 0) return null;
  if (currentIndex < 0) return shiftKey ? count - 1 : 0;
  if (!shiftKey && currentIndex >= count - 1) return 0;
  if (shiftKey && currentIndex <= 0) return count - 1;
  return null;
}

const dialogStack: symbol[] = [];

export function pushDialog(id: symbol): void {
  dialogStack.push(id);
}

export function removeDialog(id: symbol): void {
  const i = dialogStack.indexOf(id);
  if (i >= 0) dialogStack.splice(i, 1);
}

export function isTopDialog(id: symbol): boolean {
  return dialogStack[dialogStack.length - 1] === id;
}

let lockCount = 0;
let previousOverflow = '';

export function scrollLockCount(): number {
  return lockCount;
}

export function acquireScrollLock(): void {
  lockCount += 1;
  if (lockCount === 1 && typeof document !== 'undefined') {
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
}

export function releaseScrollLock(): void {
  if (lockCount === 0) return;
  lockCount -= 1;
  if (lockCount === 0 && typeof document !== 'undefined') {
    document.body.style.overflow = previousOverflow;
  }
}
