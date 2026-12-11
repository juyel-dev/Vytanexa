'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { BadgeCheck, Bell, Building2, CheckCircle2, Clock3, Eye, MapPin, Phone, Share2, Star, Users, ChevronRight } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { NotificationBadge } from '@/components/notifications/NotificationBadge';
import { UserAvatar } from '@/components/shared/UserAvatar';
import type { ChamberEditData, Day } from '@/lib/doctor-edit';

/** Shared building blocks for Doctor Home and Doctor Profile so the two screens cannot drift apart. */

export type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';

export const STATUS_STYLE: Record<VerificationStatus, string> = {
  verified: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  rejected: 'border-rose-200 bg-rose-50 text-rose-800',
  suspended: 'border-slate-200 bg-slate-100 text-slate-700',
};

export const CARD = 'rounded-2xl border border-dp-line bg-white shadow-[0_2px_10px_rgba(29,78,216,0.05)]';

function formatTime(value: string): string {
  const parts = value.split(':');
  const hours = Number(parts[0]);
  if (!Number.isFinite(hours)) return value;
  return (hours % 12 || 12) + ':' + (parts[1] ?? '00') + (hours >= 12 ? ' PM' : ' AM');
}

export function formatSchedule(schedule: ChamberEditData['schedule'], labels: Record<Day, string>): string | null {
  if (!schedule?.length) return null;
  const order: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  return [...schedule]
    .sort((a, b) => order.indexOf(a.day) - order.indexOf(b.day))
    .map((slot) => labels[slot.day] + ', ' + formatTime(slot.open) + '–' + formatTime(slot.close))
    .join(' · ');
}

export function rupees(value: number): string {
  return '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value);
}

/** Fee summary across active chambers: one price, or a min–max range. Null when no fee is set. */
export function feeSummary(chambers: ChamberEditData[]): { min: number; max: number } | null {
  const fees = chambers
    .filter((c) => c.is_active)
    .map((c) => c.consultation_fee)
    .filter((fee): fee is number => typeof fee === 'number');
  return fees.length ? { min: Math.min(...fees), max: Math.max(...fees) } : null;
}

export function useDayLabels(): Record<Day, string> {
  const t = useT('doctorPortal');
  return { mon: t('days.mon'), tue: t('days.tue'), wed: t('days.wed'), thu: t('days.thu'), fri: t('days.fri'), sat: t('days.sat'), sun: t('days.sun') };
}

/** Logo on the left; notifications and the doctor's avatar on the right. */
export function OverviewHeader({ photoUrl, name, extra }: { photoUrl: string | null; name: string; extra?: React.ReactNode }) {
  const t = useT('doctorPortal');
  return (
    <header className="flex items-center justify-between gap-3 rounded-b-[26px] bg-gradient-to-r from-dp-tint via-white to-dp-wash px-1 pb-3 pt-2">
      <Link href="/doctor" aria-label="Vytanexa" className="flex min-h-11 min-w-0 items-center gap-2">
        <Image src="/brand/vytanexa-symbol.svg" alt="" width={38} height={38} priority />
        <span className="text-[20px] font-extrabold tracking-tight text-dp-primary">Vytanexa</span>
      </Link>
      <div className="flex shrink-0 items-center gap-2.5">
        {extra}
        <Link href="/doctor/notifications" aria-label={t('profile.notifications')} className="relative flex h-11 w-11 items-center justify-center rounded-full border border-dp-line bg-white text-dp-ink shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
          <Bell className="h-[22px] w-[22px]" aria-hidden />
          <NotificationBadge className="absolute right-0 top-0" />
        </Link>
        <UserAvatar src={photoUrl} name={name} className="h-10 w-10 text-[14px] ring-2 ring-white shadow-sm" />
      </div>
    </header>
  );
}

/** Round share button; disabled until the public profile exists. */
export function ShareButton({ slug, name, enabled }: { slug: string; name: string; enabled: boolean }) {
  const t = useT('doctorPortal');
  const [state, setState] = useState<'copied' | 'failed' | null>(null);
  const [busy, setBusy] = useState(false);

  const share = async () => {
    if (!enabled || busy) return;
    setBusy(true);
    setState(null);
    const url = window.location.origin + '/doctors/' + encodeURIComponent(slug);
    try {
      if (navigator.share) {
        await navigator.share({ title: name, url });
        return;
      }
      if (!navigator.clipboard?.writeText) throw new Error('clipboard_unavailable');
      await navigator.clipboard.writeText(url);
      setState('copied');
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      try {
        if (!navigator.clipboard?.writeText) throw new Error('clipboard_unavailable');
        await navigator.clipboard.writeText(url);
        setState('copied');
      } catch {
        setState('failed');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void share()}
        disabled={!enabled || busy}
        aria-label={t('profile.share')}
        title={enabled ? t('profile.share') : t('profile.publicUnavailable')}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-dp-line bg-white text-dp-ink shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Share2 className="h-5 w-5" aria-hidden />
      </button>
      <span role={state === 'failed' ? 'alert' : 'status'} className="sr-only">
        {state === 'copied' ? t('profile.shareCopied') : state === 'failed' ? t('profile.shareFailed') : ''}
      </span>
    </>
  );
}

export function VerifiedBadgeOnAvatar({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white">
      <CheckCircle2 className="h-4 w-4" aria-hidden />
    </span>
  );
}

export function StatusPill({ status, label }: { status: VerificationStatus; label: string }) {
  return (
    <span className={'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-bold ' + STATUS_STYLE[status]}>
      {status === 'verified' ? <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> : null}
      {label}
    </span>
  );
}

/** Views · rating · patient requests, all real values; a dash when there is nothing to show yet. */
export function StatTriplet({ views, ratingAvg, ratingCount, patientRequests }: { views: number; ratingAvg: number | null; ratingCount: number; patientRequests: number }) {
  const t = useT('doctorPortal');
  const nf = new Intl.NumberFormat('en-IN');
  const cell = 'px-2 text-center';
  const value = 'mt-1 text-[20px] font-extrabold tabular-nums text-dp-ink';
  const label = 'text-[12px] leading-4 text-dp-muted';
  return (
    <div className="grid grid-cols-3 divide-x divide-dp-line rounded-2xl border border-dp-line bg-white py-3 shadow-[0_2px_10px_rgba(29,78,216,0.05)]">
      <div className={cell}>
        <Eye className="mx-auto h-5 w-5 text-dp-primary" aria-hidden />
        <p className={value}>{nf.format(views)}</p>
        <p className={label}>{t('profile.views')}</p>
      </div>
      <div className={cell}>
        <Star className="mx-auto h-5 w-5 fill-amber-400 text-amber-400" aria-hidden />
        <p className={value}>{ratingCount > 0 && ratingAvg !== null ? ratingAvg.toFixed(1) : '—'}</p>
        <p className={label}>{ratingCount > 0 ? t('profile.reviewCount', { count: ratingCount }) : t('profile.noReviewsYet')}</p>
      </div>
      <div className={cell}>
        <Users className="mx-auto h-5 w-5 text-dp-primary" aria-hidden />
        <p className={value}>{nf.format(patientRequests)}</p>
        <p className={label}>{t('profile.patientRequests')}</p>
      </div>
    </div>
  );
}

/** Chamber summary row. `callable` adds the round call button seen in the Home reference. */
export function ChamberCard({ chamber, callable = false }: { chamber: ChamberEditData; callable?: boolean }) {
  const t = useT('doctorPortal');
  const dayLabels = useDayLabels();
  const schedule = formatSchedule(chamber.schedule, dayLabels);
  const phone = chamber.phone?.replace(/[^\d+]/g, '') || null;

  return (
    <div className={CARD + ' flex items-stretch gap-2 p-3'}>
      <Link href="/doctor/chambers" className="flex min-w-0 flex-1 gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
        <span className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-dp-tint to-dp-wash text-dp-primary">
          <Building2 className="h-9 w-9" strokeWidth={1.6} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-[14px] font-bold text-dp-ink">{chamber.chamber_name}</span>
            <span className={'rounded-full px-2 py-0.5 text-[11px] font-bold ' + (chamber.is_active ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700')}>
              {chamber.is_active ? t('profile.active') : t('profile.inactive')}
            </span>
          </span>
          <span className="mt-1 flex items-start gap-1.5 text-[12px] leading-4 text-dp-muted">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="line-clamp-2">{chamber.address_line}</span>
          </span>
          <span className="mt-1 flex items-start gap-1.5 text-[12px] leading-4 text-dp-muted">
            <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="line-clamp-2">{schedule || t('profile.noTiming')}</span>
          </span>
        </span>
        {!callable && <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-dp-primary" aria-hidden />}
      </Link>
      {callable && phone && (
        <a
          href={'tel:' + phone}
          aria-label={t('home.callChamber', { name: chamber.chamber_name })}
          className="flex h-12 w-12 shrink-0 items-center justify-center self-center rounded-full bg-dp-tint text-dp-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary active:bg-dp-line"
        >
          <Phone className="h-5 w-5" aria-hidden />
        </a>
      )}
    </div>
  );
}
