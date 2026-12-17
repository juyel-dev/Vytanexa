'use client';

/**
 * Shared primitives for the two account menus (TopBar avatar menu,
 * Sidebar footer identity menu): outside-click/Escape dismissal, the
 * shared sign-out call, and the "Coming soon" tag + disabled row used
 * for items whose screens don't exist yet.
 */
import { useEffect, useRef } from 'react';
import type { useRouter } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';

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

/** Sign-out goes through a POST Route Handler (see Sidebar history:
 *  a plain client-side fetch, no navigation/frame interop needed). */
export async function signOutAdmin(router: Router) {
  await fetch('/api/admin/sign-out', { method: 'POST' }).catch(() => {});
  router.push('/login');
  router.refresh();
}

/** Small pill marking a menu item whose screen doesn't exist yet. */
export function ComingSoonTag({ label }: { label: string }) {
  return (
    <span className="ml-auto shrink-0 rounded-full bg-accent-50 px-1.5 py-px text-[10px] font-semibold leading-4 text-amber-700 ring-1 ring-amber-200/70">
      {label}
    </span>
  );
}

export const MENU_ITEM_CLASS =
  'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-admin-body text-neutral-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500';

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
      className={`${MENU_ITEM_CLASS} cursor-not-allowed opacity-60`}
    >
      <Icon className="h-4 w-4 shrink-0 text-neutral-400" strokeWidth={1.8} aria-hidden />
      <span className="truncate">{label}</span>
      <ComingSoonTag label={tag} />
    </button>
  );
}
