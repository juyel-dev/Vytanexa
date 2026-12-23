'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Keeps an in-page editor from being lost. While `open`, browser Back closes the editor instead of
 * leaving the tab; with unsaved changes, Back and in-app links ask first and reload/close warns.
 * Call `close()` for every other way of closing the editor so the history entry is removed.
 */
export function useLeaveGuard({ open, dirty, onClose }: { open: boolean; dirty: boolean; onClose: () => void }) {
  const [pending, setPending] = useState<{ href: string | null } | null>(null);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const ignorePop = useRef(false);
  // Whether our extra history entry exists. Kept here, not in history.state: router.refresh()
  // rewrites the state of the current entry and would drop a flag stored there.
  const pushed = useRef(false);

  const mark = () => {
    if (pushed.current) return;
    window.history.pushState(window.history.state, '');
    pushed.current = true;
  };

  const close = () => {
    setPending(null);
    if (pushed.current) {
      pushed.current = false;
      ignorePop.current = true;
      window.history.back();
    }
    onCloseRef.current();
  };

  useEffect(() => {
    if (!open) return;
    ignorePop.current = false;
    mark();

    const onPop = () => {
      if (ignorePop.current) {
        ignorePop.current = false;
        return;
      }
      pushed.current = false;
      if (dirtyRef.current) {
        mark();
        setPending({ href: null });
      } else {
        onCloseRef.current();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      setPending({ href: a.pathname + a.search + a.hash });
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) e.preventDefault();
    };

    window.addEventListener('popstate', onPop);
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [open]);

  /** The caller is about to replace our history entry itself (discard, then follow a link). */
  const forget = () => {
    pushed.current = false;
    setPending(null);
  };

  return { pending, close, forget, ask: () => (dirtyRef.current ? setPending({ href: null }) : close()), keep: () => setPending(null) };
}
