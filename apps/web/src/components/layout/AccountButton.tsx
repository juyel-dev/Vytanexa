'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronRight, UserRound } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { providerProfile } from '@/lib/auth-profile';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { DoctorModeSwitchButton } from '@/components/doctor-portal/DoctorModeSwitchButton';
import { BottomSheet } from '@/components/ui/BottomSheet';

type Auth = { state: 'loading' } | { state: 'guest' } | { state: 'user'; name: string | null; avatarUrl: string | null };

/**
 * Top-bar account entry. The account actions open in the shared bottom sheet
 * instead of floating over the Home hero, keeping the narrow app shell clear.
 */
export function AccountButton({ isDoctor = false }: { isDoctor?: boolean }) {
  const t = useT('common');
  const td = useT('doctorPortal');
  const [auth, setAuth] = useState<Auth>({ state: 'loading' });
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    const apply = (user: (Parameters<typeof providerProfile>[0] & { email?: string | null }) | undefined) => {
      if (cancelled) return;
      if (!user) return setAuth({ state: 'guest' });
      const p = providerProfile(user);
      setAuth({ state: 'user', name: p.name ?? user.email ?? null, avatarUrl: p.avatarUrl });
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
    <div className="relative ml-1">
      <button
        type="button"
        aria-label={t('account')}
        aria-expanded={menu}
        aria-haspopup="dialog"
        onClick={() => setMenu((value) => !value)}
        className="flex h-8 w-8 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
      >
        <UserAvatar src={auth.avatarUrl} name={auth.name} className="h-8 w-8 text-[13px]" />
      </button>

      <BottomSheet open={menu} onClose={() => setMenu(false)} title={t('account')}>
        <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white">
          <Link
            href="/account"
            onClick={() => setMenu(false)}
            className="flex min-h-[56px] items-center gap-3.5 px-4 py-2.5 text-left transition-colors hover:bg-neutral-50 active:bg-neutral-100"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600">
              <UserRound className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 text-[15px] font-medium text-neutral-900">
              {td('mode.manageAccount')}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
          </Link>
          {isDoctor && <DoctorModeSwitchButton variant="sheet" />}
        </div>
      </BottomSheet>
    </div>
  );
}
