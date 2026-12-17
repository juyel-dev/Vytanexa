'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AlertTriangle, CalendarDays, ChevronRight, Clock3, EyeOff, MapPin, UserRound, type LucideIcon } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { useResolvedLocale } from '@/lib/i18n-client';
import { Notice } from '@/components/auth/ui';
import { COMPLETENESS_KEYS } from '@/lib/doctor-portal';
import type { DoctorHomeStats } from '@/lib/queries/doctor-portal';
import type { WeeklySummary as WeeklySummaryData } from '@/lib/lead-outcome';
import { WeeklySummary } from '@/components/doctor-portal/WeeklySummary';
import { CARD, OverviewHeader, compactNumber } from '@/components/doctor-portal/overview-ui';

type Props = {
  name: string;
  slug: string;
  status: 'pending' | 'verified' | 'rejected' | 'suspended';
  hidden: boolean;
  registrationUnverified: boolean;
  views: number;
  chambers: number;
  percent: number;
  missing: string[];
  stats: DoctorHomeStats;
  summary: WeeklySummaryData | null;
};

type Attention = { key: string; Icon: LucideIcon; tone: string; title: string; sub: string; href: string };

/** "42 minutes ago" in the viewer's language. Computed after mount so server and client markup match. */
function relativeAgo(iso: string, locale: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (minutes < 60) return rtf.format(-minutes, 'minute');
  if (minutes < 1440) return rtf.format(-Math.round(minutes / 60), 'hour');
  return rtf.format(-Math.round(minutes / 1440), 'day');
}

export function DashboardHome({ name, slug, status, hidden, views, chambers, percent, missing, stats, summary }: Props) {
  const t = useT('doctorPortal');
  const locale = useResolvedLocale();
  const dateLocale = locale === 'bn' ? 'bn-IN' : locale === 'hi' ? 'hi-IN' : 'en-IN';
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [oldestAgo, setOldestAgo] = useState<string | null>(null);

  useEffect(() => {
    setOldestAgo(stats.oldestNewAt ? relativeAgo(stats.oldestNewAt, dateLocale) : null);
  }, [stats.oldestNewAt, dateLocale]);

  const setHidden = async (next: boolean) => {
    setBusy(true);
    setFailed(false);
    const { error } = await createClient().rpc('doctor_set_hidden', { p_hidden: next });
    setBusy(false);
    if (error) {
      setFailed(true);
      return;
    }
    setConfirming(false);
    router.refresh();
  };

  const publicVisible = status === 'verified' && !hidden;
  const firstMissing = COMPLETENESS_KEYS.find((k) => missing.includes(k));

  const attention: Attention[] = [];
  if (hidden) attention.push({ key: 'hidden', Icon: EyeOff, tone: 'bg-neutral-100 text-neutral-700', title: t('dash.attHiddenTitle'), sub: t('dash.attHiddenSub'), href: '/doctor/profile' });
  if (status === 'pending') attention.push({ key: 'pending', Icon: Clock3, tone: 'bg-amber-50 text-amber-700', title: t('dash.attPendingTitle'), sub: t('dash.attPendingSub'), href: '/doctor/profile' });
  if (status === 'rejected') attention.push({ key: 'rejected', Icon: AlertTriangle, tone: 'bg-rose-50 text-rose-700', title: t('dash.attRejectedTitle'), sub: t('dash.attRejectedSub'), href: '/doctor/profile/edit' });
  if (chambers === 0) attention.push({ key: 'chamber', Icon: MapPin, tone: 'bg-brand-50 text-dp-primary', title: t('dash.attNoChamberTitle'), sub: t('dash.attNoChamberSub'), href: '/doctor/chambers?tab=chamber' });
  if (percent < 100 && firstMissing && !(chambers === 0 && firstMissing === 'chamber')) {
    attention.push({ key: 'complete', Icon: UserRound, tone: 'bg-emerald-50 text-emerald-700', title: t('dash.attFinishTitle'), sub: t(`home.missing.${firstMissing}`), href: '/doctor/profile/edit' });
  }

  const rating = stats.ratingCount > 0 && stats.ratingAvg !== null ? stats.ratingAvg.toFixed(1) : '—';

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-6 px-4 pb-8 pt-1 sm:px-5">
      <OverviewHeader slug={slug} hidden={hidden} publicVisible={publicVisible} />

      <section className="space-y-1">
        <h1 className="text-[28px] font-semibold leading-8 tracking-[-0.035em] text-neutral-950">{t('home.greeting', { name })}</h1>
      </section>

      {stats.newCount > 0 ? (
        <section className="rounded-[28px] border border-neutral-200/80 bg-white p-5 shadow-[0_4px_24px_rgba(15,23,42,0.045)]">
          <p className="text-[13px] font-semibold text-neutral-600">{t('dash.waitingLabel')}</p>
          <div className="mt-2 flex items-center gap-4">
            <span className="text-[64px] font-extrabold leading-[64px] tracking-[-0.04em] tabular-nums text-neutral-950">{stats.newCount}</span>
            <div className="min-w-0">
              <p className="text-[16px] font-semibold leading-[22px] text-neutral-900">{stats.newCount === 1 ? t('dash.newOne') : t('dash.newMany')}</p>
              {oldestAgo && <p className="mt-0.5 text-[13px] leading-[18px] text-neutral-600">{t('dash.oldest', { time: oldestAgo })}</p>}
            </div>
          </div>
          <Link
            href="/doctor/requests"
            className="mt-4 flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-dp-action text-[15px] font-semibold text-white transition-colors hover:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2"
          >
            {t('dash.open')} <ChevronRight className="h-[18px] w-[18px]" aria-hidden />
          </Link>
          <p className="mt-3 text-[12px] leading-[17px] text-neutral-600">{t('dash.patientsWaiting')}</p>
        </section>
      ) : (
        <section className="rounded-[28px] border border-neutral-200/80 bg-white p-5">
          <p className="text-[16px] font-semibold text-neutral-900">{attention.length > 0 ? t('dash.noNewTitle') : t('dash.caughtUpTitle')}</p>
          <p className="mt-1 text-[13px] leading-5 text-neutral-600">{t('dash.caughtUpBody')}</p>
          <Link href="/doctor/requests" className="mt-3 inline-flex min-h-11 items-center text-[14px] font-semibold text-dp-primary">
            {t('dash.open')} →
          </Link>
        </section>
      )}

      <section className={CARD + ' grid grid-cols-3 divide-x divide-neutral-100'} aria-label={t('dash.statViews')}>
        {[
          { value: compactNumber(views), label: t('dash.statViews') },
          { value: rating, label: stats.ratingCount > 0 ? `${t('dash.statRating')} · ${stats.ratingCount}` : t('dash.ratingNone') },
          { value: String(stats.totalRequests), label: t('dash.statRequests') },
        ].map((stat) => (
          <div key={stat.label} className="px-3 py-3.5">
            <p className="text-[22px] font-semibold leading-7 tabular-nums text-neutral-950">{stat.value}</p>
            <p className="mt-0.5 text-[11px] font-semibold leading-[15px] text-neutral-600">{stat.label}</p>
          </div>
        ))}
      </section>

      {summary && <WeeklySummary summary={summary} />}

      {attention.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[18px] font-semibold tracking-tight text-neutral-950">{t('dash.attentionTitle')}</h2>
          <div className={CARD + ' divide-y divide-neutral-100 overflow-hidden'}>
            {attention.map(({ key, Icon, tone, title, sub, href }) => (
              <Link
                key={key}
                href={href}
                className="flex min-h-[68px] items-center gap-3 px-4 py-3 transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-dp-primary"
              >
                <span className={'flex h-10 w-10 shrink-0 items-center justify-center rounded-full ' + tone}>
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold leading-5 text-neutral-900">{title}</span>
                  <span className="block text-[12px] leading-[17px] text-neutral-600">{sub}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      )}

      <Link
        href="/doctor/chambers"
        className={CARD + ' flex min-h-[68px] items-center gap-3 px-4 py-3 transition-colors hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary'}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-dp-tint text-dp-primary">
          <CalendarDays className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold leading-5 text-neutral-900">{t('dash.scheduleTitle')}</span>
          <span className="block text-[12px] leading-[17px] text-neutral-600">{t('dash.scheduleBody')}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
      </Link>

      <section className={CARD + ' p-4'}>
        <p className="text-[14px] font-semibold text-neutral-900">{t('home.visibility.title')}</p>
        <p className="mt-1 text-[13px] text-neutral-600">{hidden ? t('home.visibility.hiddenBody') : t('home.visibility.visibleBody')}</p>
        {publicVisible && (
          <Link href={`/doctors/${slug}`} className="mt-2 inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-dp-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
            {t('home.viewPublic')} <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        )}
        {failed && (
          <div className="mt-3">
            <Notice>{t('home.visibility.failed')}</Notice>
          </div>
        )}
        {hidden ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => setHidden(false)}
            className="mt-3 flex h-12 w-full items-center justify-center rounded-2xl bg-dp-action text-[15px] font-semibold text-white disabled:opacity-40"
          >
            {t('home.visibility.show')}
          </button>
        ) : confirming ? (
          <div className="mt-3 rounded-xl bg-neutral-50 p-3">
            <p className="text-[14px] font-semibold text-neutral-900">{t('home.visibility.hideConfirmTitle')}</p>
            <p className="mt-1 text-[13px] text-neutral-600">{t('home.visibility.hideConfirmBody')}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} onClick={() => setHidden(true)} className="h-11 flex-1 rounded-xl bg-emergency-600 text-[14px] font-semibold text-white disabled:opacity-40">
                {t('home.visibility.confirmHide')}
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="h-11 flex-1 rounded-xl border border-neutral-300 bg-white text-[14px] font-semibold text-neutral-800">
                {t('home.visibility.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="mt-3 flex h-12 w-full items-center justify-center rounded-2xl border border-neutral-300 bg-white text-[15px] font-semibold text-neutral-800 active:bg-neutral-50">
            {t('home.visibility.hide')}
          </button>
        )}
      </section>
    </main>
  );
}
