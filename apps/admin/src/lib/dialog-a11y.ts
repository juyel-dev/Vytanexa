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

/**
 * Minimal node shape for background isolation, satisfied by real DOM
 * elements as well as plain test doubles.
 */
export type DialogNode = {
  parentElement: DialogNode | null;
  children: ArrayLike<DialogNode>;
  inert?: boolean;
};

/** Every sibling of the dialog panel and of each of its ancestors. */
export function siblingsAlongPath(root: DialogNode): DialogNode[] {
  const out: DialogNode[] = [];
  let node: DialogNode | null = root;
  while (node && node.parentElement) {
    for (const sib of Array.from(node.parentElement.children)) {
      if (sib !== node) out.push(sib);
    }
    node = node.parentElement;
  }
  return out;
}

/**
 * Marks everything outside the dialog inert (audit P2): background content
 * leaves the tab order, pointer interaction and the accessibility tree's
 * actionable set — the enforcement behind aria-modal. Only newly-inerted
 * nodes are returned/recorded, so nested dialogs restore correctly: an
 * inner dialog never un-inerts what an outer dialog inerted.
 */
export function inertBackground(root: DialogNode): DialogNode[] {
  const inerted: DialogNode[] = [];
  for (const sib of siblingsAlongPath(root)) {
    if (!sib.inert) {
      sib.inert = true;
      inerted.push(sib);
    }
  }
  return inerted;
}

export function restoreBackground(inerted: DialogNode[]): void {
  for (const el of inerted) el.inert = false;
}
