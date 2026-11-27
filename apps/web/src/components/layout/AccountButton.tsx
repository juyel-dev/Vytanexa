'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { UserRound } from 'lucide-react';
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
  const [auth, setAuth] = useState<Auth>({ state: 'loading' });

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
    <Link
      href="/account"
      aria-label={t('account')}
      className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-[13px] font-bold text-brand-700 ring-1 ring-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
    >
      {auth.initial || <UserRound className="h-4 w-4" aria-hidden />}
    </Link>
  );
}
