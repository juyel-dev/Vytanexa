'use client';

/**
 * Shared primitives for the shell account menu (ported from draft #310,
 * #317 split step c): outside-click/Escape dismissal, the shared
 * sign-out call, and the "Coming soon" tag + disabled row used for
 * items whose screens don't exist yet. Styles come from the shell CSS
 * module (same folder) so the menu matches the workspace chrome.
 */
import { useEffect, useRef } from 'react';
import type { useRouter } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import styles from './AdminShell.module.css';

/** Close `onClose` on outside pointer-down or Escape while open. */
export function useMenuDismiss<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);
  return ref;
}

type Router = ReturnType<typeof useRouter>;

/**
 * Sign-out goes through a POST Route Handler (a plain client-side fetch,
 * no navigation/frame interop needed). Returns true when the session
 * was cleared and navigation happened; false on HTTP/network failure so
 * the caller can surface an error instead of silently bouncing.
 */
export async function signOutAdmin(router: Router): Promise<boolean> {
  try {
    const response = await fetch('/api/admin/sign-out', { method: 'POST' });
    if (!response.ok) return false;
  } catch {
    return false;
  }
  router.replace('/login');
  router.refresh();
  return true;
}

/** Small pill marking a menu item whose screen doesn't exist yet. */
export function ComingSoonTag({ label }: { label: string }) {
  return <span className={styles.comingSoonTag}>{label}</span>;
}

/** A menu row for a not-yet-built screen: rendered as a disabled
 *  button so it reads as part of the menu but can't be activated. */
export function DisabledMenuItem({
  icon: Icon,
  label,
  tag,
}: {
  icon: LucideIcon;
  label: string;
  tag: string;
}) {
  return (
    <button
      type="button"
      disabled
      aria-disabled="true"
      role="menuitem"
      className={`${styles.accountMenuItem} ${styles.menuItemDisabled}`}
    >
      <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
      <span className={styles.menuItemLabel}>{label}</span>
      <ComingSoonTag label={tag} />
    </button>
  );
}
