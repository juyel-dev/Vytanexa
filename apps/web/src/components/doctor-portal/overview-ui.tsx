'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BadgeCheck, Bell, Building2, CheckCircle2, Clock3, Eye, EyeOff, MapPin, Phone, Share2, Star, Users, ChevronRight, Menu, Home, MessageSquareText, Pencil, type LucideIcon } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useT } from '@vytanexa/i18n/client';
import { NotificationBadge } from '@/components/notifications/NotificationBadge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { BackToUserModeButton } from '@/components/doctor-portal/BackToUserModeButton';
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

function MenuLinkRow({ href, label, Icon, onClick }: { href: string; label: string; Icon: LucideIcon; onClick: () => void }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex min-h-[56px] items-center gap-3.5 px-4 py-2.5 transition-colors hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-dp-primary"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-dp-wash text-dp-primary">
        <Icon className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden />
      </span>
      <span className="min-w-0 flex-1 text-[15px] font-semibold text-dp-ink">{label}</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
    </Link>
  );
}

/**
 * Profile visibility switch for the hamburger menu, reusing the same
 * `doctor_set_hidden` RPC as Doctor Home's visibility card. Hiding asks
 * for confirmation inline; showing again applies immediately.
 */
export function MenuVisibilityToggle({ hidden }: { hidden: boolean }) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const apply = async (next: boolean) => {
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

  return (
    <div className="px-4 py-3.5">
      <div className="flex items-center gap-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-dp-wash text-dp-primary">
          {hidden ? <EyeOff className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden /> : <Eye className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-dp-ink">{t('home.visibility.title')}</span>
          <span className="mt-0.5 block text-[12px] leading-4 text-neutral-600">{hidden ? t('home.visibility.hiddenBody') : t('home.visibility.visibleBody')}</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={!hidden}
          aria-label={t('home.visibility.title')}
          disabled={busy || confirming}
          onClick={() => (hidden ? void apply(false) : setConfirming(true))}
          className={
            'relative h-7 w-12 shrink-0 rounded-full p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2 disabled:opacity-50 ' +
            (!hidden ? 'bg-emerald-500' : 'bg-neutral-300')
          }
        >
          <span aria-hidden className={'block h-5 w-5 rounded-full bg-white shadow transition-transform ' + (!hidden ? 'translate-x-5' : 'translate-x-0')} />
        </button>
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-[12px] font-medium text-emergency-600">
          {t('home.visibility.failed')}
        </p>
      )}
      {confirming && !hidden && (
        <div className="mt-3 rounded-xl bg-neutral-50 p-3">
          <p className="text-[14px] font-semibold text-neutral-900">{t('home.visibility.hideConfirmTitle')}</p>
          <p className="mt-1 text-[13px] leading-5 text-neutral-600">{t('home.visibility.hideConfirmBody')}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void apply(true)}
              className="h-11 flex-1 rounded-xl bg-emergency-600 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emergency-600 disabled:opacity-40"
            >
              {t('home.visibility.confirmHide')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirming(false)}
              className="h-11 flex-1 rounded-xl border border-neutral-300 bg-white text-[14px] font-semibold text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary disabled:opacity-40"
            >
              {t('home.visibility.cancel')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Doctor Profile header: notifications plus a hamburger More menu. */
export function OverviewHeader({ extra, slug, hidden, publicVisible }: { extra?: React.ReactNode; slug?: string; hidden?: boolean; publicVisible?: boolean }) {
  const t = useT('doctorPortal');
  const [moreOpen, setMoreOpen] = useState(false);
  const closeMenu = () => setMoreOpen(false);
  // Pages that pass slug/hidden get the settings menu (Edit, Chambers, Notifications,
  // Preview Public, Visibility, then mode switch below). Other console pages keep the
  // plain navigation list until they pass the same data.
  const hasSettingsMenu = slug !== undefined && hidden !== undefined;
  const menuItems = [
    { href: '/doctor', label: t('nav.home'), Icon: Home },
    { href: '/doctor/requests', label: t('nav.requests'), Icon: MessageSquareText },
    { href: '/doctor/chambers?tab=chamber', label: t('profile.manageChambers'), Icon: Building2 },
    { href: '/doctor/profile/edit', label: t('profile.edit'), Icon: Pencil },
    { href: '/doctor/notifications', label: t('profile.notifications'), Icon: Bell },
  ];

  return (
    <>
      <header className="flex items-center justify-between gap-3 px-0 pb-1 pt-2">
        <Link href="/doctor" aria-label="Vytanexa" className="flex min-h-11 min-w-0 items-center gap-2">
          <Image src="/brand/vytanexa-symbol.svg" alt="" width={38} height={38} priority />
          <span className="text-[20px] font-extrabold tracking-tight text-dp-primary">Vytanexa</span>
        </Link>
        <div className="flex shrink-0 items-center gap-2.5">
          {extra}
          <Link href="/doctor/notifications" aria-label={t('profile.notifications')} className="relative flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
            <Bell className="h-[22px] w-[22px]" aria-hidden />
            <NotificationBadge className="absolute right-0 top-0" />
          </Link>
          <button
            type="button"
            aria-label={t('profile.moreMenu')}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary"
          >
            <Menu className="h-[22px] w-[22px]" strokeWidth={2} aria-hidden />
          </button>
        </div>
      </header>

      <BottomSheet open={moreOpen} onClose={() => setMoreOpen(false)} title={hasSettingsMenu ? t('ref.settings') : t('profile.moreMenu')}>
        {hasSettingsMenu ? (
          <div className="divide-y divide-dp-line overflow-hidden rounded-2xl border border-dp-line bg-white">
            <MenuLinkRow href="/doctor/profile/edit" label={t('ref.editProfile')} Icon={Pencil} onClick={closeMenu} />
            <MenuLinkRow href="/doctor/chambers?tab=chamber" label={t('profile.manageChambers')} Icon={Building2} onClick={closeMenu} />
            <MenuLinkRow href="/doctor/notifications" label={t('profile.notifications')} Icon={Bell} onClick={closeMenu} />
            {publicVisible ? (
              <MenuLinkRow href={`/doctors/${encodeURIComponent(slug)}`} label={t('ref.previewPublic')} Icon={Eye} onClick={closeMenu} />
            ) : (
              <div aria-disabled="true" className="flex min-h-[56px] items-center gap-3.5 px-4 py-2.5 opacity-70">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-dp-wash text-dp-primary">
                  <EyeOff className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-dp-ink">{t('ref.previewPublic')}</span>
                  <span className="mt-0.5 block text-[12px] leading-4 text-neutral-600">{t('profile.publicUnavailable')}</span>
                </span>
              </div>
            )}
            <MenuVisibilityToggle hidden={hidden} />
          </div>
        ) : (
          <div className="divide-y divide-dp-line overflow-hidden rounded-2xl border border-dp-line bg-white">
            {menuItems.map(({ href, label, Icon }) => (
              <MenuLinkRow key={href} href={href} label={label} Icon={Icon} onClick={closeMenu} />
            ))}
          </div>
        )}
        <div className="mt-4 rounded-2xl bg-dp-ink px-4 py-4">
          <BackToUserModeButton />
        </div>
      </BottomSheet>
    </>
  );
}

/** Share button (round, or square to sit beside the profile CTA row); disabled until the public profile exists. */
export function ShareButton({ slug, name, enabled, variant = 'round' }: { slug: string; name: string; enabled: boolean; variant?: 'round' | 'square' }) {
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
        className={
          variant === 'square'
            ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 shadow-sm transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary disabled:cursor-not-allowed disabled:opacity-45'
            : 'flex h-11 w-11 items-center justify-center rounded-full border border-dp-line bg-white text-dp-ink shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary disabled:cursor-not-allowed disabled:opacity-45'
        }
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
      <Link href="/doctor/chambers?tab=chamber" className="flex min-w-0 flex-1 gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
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

/* ───────── helpers used by the reference-matched screens ───────── */

/** 1200 → "1.2K", 12500 → "12.5K", 999 → "999". */
export function compactNumber(n: number): string {
  if (n < 1000) return String(n);
  const k = n / 1000;
  return (k >= 100 || Number.isInteger(k) ? Math.round(k) : Math.round(k * 10) / 10) + 'K';
}

/** "Mon – Sat, 9:00 AM – 7:00 PM": consecutive days with the same hours are merged. */
export function groupedSchedule(schedule: ChamberEditData['schedule'], labels: Record<Day, string>): string | null {
  if (!schedule?.length) return null;
  const order: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const sorted = [...schedule].sort((a, b) => order.indexOf(a.day) - order.indexOf(b.day));
  const groups: { from: Day; to: Day; open: string; close: string }[] = [];
  for (const s of sorted) {
    const last = groups[groups.length - 1];
    if (last && last.open === s.open && last.close === s.close && order.indexOf(last.to) + 1 === order.indexOf(s.day)) last.to = s.day;
    else groups.push({ from: s.day, to: s.day, open: s.open, close: s.close });
  }
  return groups
    .map((g) => (g.from === g.to ? labels[g.from] : labels[g.from] + ' – ' + labels[g.to]) + ', ' + formatTime(g.open) + ' – ' + formatTime(g.close))
    .join(' · ');
}

/** "Dr." in teal, rest in navy, as in the reference. */
export function DrName({ name }: { name: string }) {
  const m = /^(Dr\.?)\s+(.*)$/i.exec(name.trim());
  if (!m) return <>{name}</>;
  return <><span className="text-[#0E7C86]">{m[1]}</span> {m[2]}</>;
}

/** Chamber card exactly as drawn: thumbnail, name + Active pill, address, hours, then chevron or call button. */
export function ChamberRow({ chamber, variant }: { chamber: ChamberEditData; variant: 'chevron' | 'call' }) {
  const t = useT('doctorPortal');
  const labels = useDayLabels();
  const hours = groupedSchedule(chamber.schedule, labels);
  const phone = chamber.phone?.replace(/[^\d+]/g, '') || null;
  return (
    <div className="flex items-center gap-3 px-3 py-3">
      <Link href="/doctor/chambers?tab=chamber" className="flex min-w-0 flex-1 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
        <span className="flex h-[74px] w-[84px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-dp-tint to-dp-wash text-dp-primary">
          <Building2 className="h-9 w-9" strokeWidth={1.6} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[16px] font-bold leading-5 text-dp-ink">{chamber.chamber_name}</span>
            <span className={'rounded-full px-2.5 py-0.5 text-[12px] font-semibold ' + (chamber.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700')}>{chamber.is_active ? t('ref.active') : t('profile.inactive')}</span>
          </span>
          <span className="mt-1 flex items-center gap-1.5 text-[13px] text-dp-body"><MapPin className="h-4 w-4 shrink-0" aria-hidden /><span className="truncate">{chamber.address_line}</span></span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-dp-body"><Clock3 className="h-4 w-4 shrink-0" aria-hidden /><span className="truncate">{hours || t('ref.noTiming')}</span></span>
        </span>
        {variant === 'chevron' && <ChevronRight className="h-5 w-5 shrink-0 text-dp-primary" aria-hidden />}
      </Link>
      {variant === 'call' && phone && (
        <a href={'tel:' + phone} aria-label={t('ref.call', { name: chamber.chamber_name })} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-dp-tint text-dp-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary active:bg-dp-line">
          <Phone className="h-5 w-5" aria-hidden />
        </a>
      )}
    </div>
  );
}
