'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LogOut, UserRound } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';

type Auth = { state: 'loading' } | { state: 'guest' } | { state: 'user'; initial: string };

function initialOf(u: { email?: string | null; user_metadata?: Record<string, unknown> }): string {
  const name = (u.user_metadata?.full_name ?? u.user_metadata?.name ?? u.email ?? '') as string;
  return Array.from(name.trim())[0]?.toUpperCase() ?? '';
}

/**
 * Top-bar account entry (top right). Guests get a "Sign in" pill; signed-in users get an avatar
 * that opens /account. Auth state is read client-side so the cached home page stays static.
 */
export function AccountButton() {
  const t = useT('common');
  const router = useRouter();
  const [auth, setAuth] = useState<Auth>({ state: 'loading' });
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menu]);

  async function signOut() {
    setBusy(true);
    try {
      const res = await fetch('/api/auth/signout', { method: 'POST' });
      if (!res.ok) throw new Error('signout');
      await createClient().auth.signOut({ scope: 'local' }).catch(() => {});
      setMenu(false);
      setAuth({ state: 'guest' });
      router.refresh();
    } catch {
      /* stay signed in; the menu remains so the user can retry */
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    const apply = (user: Parameters<typeof initialOf>[0] | null | undefined) => {
      if (cancelled) return;
      setAuth(user ? { state: 'user', initial: initialOf(user) } : { state: 'guest' });
    };
    void supabase.auth.getSession().then(({ data }) => apply(data.session?.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => apply(session?.user));
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  if (auth.state === 'loading') return <span aria-hidden className="h-8 w-8" />;

  if (auth.state === 'guest') {
    return (
      <Link
        href="/auth/login?returnUrl=/account"
        className="ml-1 inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-600 px-3 text-[13px] font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
      >
        <UserRound className="h-4 w-4" aria-hidden />
        {t('signIn')}
      </Link>
    );
  }

  return (
    <div ref={box} className="relative ml-1">
      <button
        type="button"
        aria-label={t('account')}
        aria-expanded={menu}
        aria-haspopup="menu"
        onClick={() => setMenu((v) => !v)}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-[13px] font-bold text-brand-700 ring-1 ring-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
      >
        {auth.initial || <UserRound className="h-4 w-4" aria-hidden />}
      </button>
      {menu && (
        <div role="menu" className="absolute right-0 top-10 z-dropdown w-44 overflow-hidden rounded-xl border border-neutral-200 bg-white py-1 shadow-lg">
          <Link role="menuitem" href="/account" onClick={() => setMenu(false)} className="flex items-center gap-2 px-3 py-2.5 text-[14px] text-neutral-800 hover:bg-neutral-50">
            <UserRound className="h-4 w-4 text-neutral-500" aria-hidden />
            {t('account')}
          </Link>
          <button type="button" role="menuitem" disabled={busy} onClick={() => void signOut()} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[14px] text-emergency-700 hover:bg-neutral-50 disabled:opacity-50">
            <LogOut className="h-4 w-4" aria-hidden />
            {t('signOut')}
          </button>
        </div>
      )}
    </div>
  );
}
