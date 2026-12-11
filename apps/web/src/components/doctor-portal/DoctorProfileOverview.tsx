'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import {
  BadgeCheck, BarChart3, Bell, BookOpen, Building2, CheckCircle2,
  ChevronRight, Clock3, Eye, GraduationCap, Languages, MapPin,
  MessageCircle, Pencil, Share2, Settings, Star, Users, Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { NotificationBadge } from '@/components/notifications/NotificationBadge';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { BackToUserModeButton } from '@/components/doctor-portal/BackToUserModeButton';
import type { ChamberEditData, Day } from '@/lib/doctor-edit';

type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';
type Props = {
  name: string;
  slug: string;
  photoUrl: string | null;
  bio: string | null;
  specialty: string | null;
  degrees: string[];
  languages: string[];
  experienceYears: number;
  status: VerificationStatus;
  hidden: boolean;
  registrationUnverified: boolean;
  views: number;
  activeChambers: number;
  completeness: number;
  ratingAvg: number | null;
  ratingCount: number;
  chambers: ChamberEditData[];
};
type ShortcutKey = 'insights' | 'reviews' | 'community' | 'settings';
type Shortcut = { key: ShortcutKey; Icon: LucideIcon; href?: string; comingSoon?: boolean; disabled?: boolean };

const STATUS_STYLE: Record<VerificationStatus, string> = {
  verified: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  pending: 'border-amber-200 bg-amber-50 text-amber-700',
  rejected: 'border-rose-200 bg-rose-50 text-rose-700',
  suspended: 'border-slate-200 bg-slate-100 text-slate-700',
};

function formatTime(value: string): string {
  const parts = value.split(':');
  const hours = Number(parts[0]);
  if (!Number.isFinite(hours)) return value;
  return (hours % 12 || 12) + ':' + (parts[1] ?? '00') + (hours >= 12 ? ' PM' : ' AM');
}

function formatSchedule(schedule: ChamberEditData['schedule'], labels: Record<Day, string>): string | null {
  if (!schedule?.length) return null;
  const order: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  return [...schedule]
    .sort((a, b) => order.indexOf(a.day) - order.indexOf(b.day))
    .map((slot) => labels[slot.day] + ', ' + formatTime(slot.open) + '–' + formatTime(slot.close))
    .join(' · ');
}

function rupees(value: number): string {
  return '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value);
}

function InfoRow({ Icon, label, value, last = false }: { Icon: LucideIcon; label: string; value: string; last?: boolean }) {
  return (
    <div className={'flex min-h-[52px] items-center gap-3 px-3 py-2.5 ' + (last ? '' : 'border-b border-[#E7EEFA]')}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F0F5FF] text-[#1763D1]">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className="w-[38%] shrink-0 text-[11px] font-medium text-[#536789]">{label}</span>
      <span className="min-w-0 flex-1 break-words text-right text-[11px] font-semibold text-[#172B50]">{value}</span>
    </div>
  );
}

function ShortcutCard({
  Icon, title, hint, href, comingSoon, disabled, comingSoonLabel, unavailableLabel,
}: {
  Icon: LucideIcon; title: string; hint: string; href?: string;
  comingSoon?: boolean; disabled?: boolean; comingSoonLabel: string; unavailableLabel: string;
}) {
  const content = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EAF2FF] text-[#1763D1]">
        <Icon className="h-5 w-5" strokeWidth={2} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-bold text-[#14234A]">{title}</span>
        <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">{hint}</span>
      </span>
      {comingSoon || disabled ? (
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[9px] font-bold text-slate-500">
          {comingSoon ? comingSoonLabel : unavailableLabel}
        </span>
      ) : <ChevronRight className="h-4 w-4 shrink-0 text-[#1763D1]" aria-hidden />}
    </>
  );

  if (href && !comingSoon && !disabled) {
    return <Link href={href} className="flex min-h-[82px] items-center gap-2.5 rounded-2xl border border-[#DCE7FF] bg-white p-3 shadow-[0_2px_8px_rgba(29,78,216,0.04)] transition-colors hover:bg-[#F8FBFF] active:bg-[#F0F6FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1763D1]">{content}</Link>;
  }
  return <div aria-disabled="true" className="flex min-h-[82px] items-center gap-2.5 rounded-2xl border border-[#DCE7FF] bg-white p-3 opacity-75">{content}</div>;
}

export function DoctorProfileOverview({
  name, slug, photoUrl, bio, specialty, degrees, languages, experienceYears,
  status, hidden, registrationUnverified, views, activeChambers, completeness,
  ratingAvg, ratingCount, chambers,
}: Props) {
  const t = useT('doctorPortal');
  const [shareState, setShareState] = useState<'copied' | 'failed' | null>(null);
  const [sharing, setSharing] = useState(false);
  const [expandedBio, setExpandedBio] = useState(false);

  const publicVisible = status === 'verified' && !hidden;
  const statusLabel = status === 'verified'
    ? registrationUnverified ? t('profile.registrationReview') : t('profile.verified')
    : status === 'pending' ? t('profile.pending')
      : status === 'rejected' ? t('profile.rejected') : t('profile.suspended');
  const statusDescription = hidden ? t('profile.hiddenDescription')
    : status === 'verified' ? t('profile.liveDescription')
      : status === 'pending' ? t('profile.pendingDescription')
        : status === 'rejected' ? t('profile.rejectedDescription') : t('profile.suspendedDescription');

  const activeChamberRows = chambers.filter((chamber) => chamber.is_active);
  const chamberCards = activeChamberRows.length ? activeChamberRows.slice(0, 2) : chambers.slice(0, 1);
  const fees = activeChamberRows
    .map((chamber) => chamber.consultation_fee)
    .filter((fee): fee is number => typeof fee === 'number');
  const minimumFee = fees.length ? Math.min(...fees) : null;
  const maximumFee = fees.length ? Math.max(...fees) : null;
  const feeLabel = minimumFee === null ? t('profile.notAdded')
    : maximumFee === null || minimumFee === maximumFee
      ? rupees(minimumFee) + ' ' + t('profile.perConsultation')
      : rupees(minimumFee) + ' – ' + rupees(maximumFee);

  const dayLabels: Record<Day, string> = {
    mon: t('days.mon'), tue: t('days.tue'), wed: t('days.wed'),
    thu: t('days.thu'), fri: t('days.fri'), sat: t('days.sat'), sun: t('days.sun'),
  };
  const shareProfile = async () => {
    if (!publicVisible || sharing) return;
    setSharing(true);
    setShareState(null);
    const url = window.location.origin + '/doctors/' + encodeURIComponent(slug);
    try {
      if (navigator.share) {
        await navigator.share({ title: name, url });
        return;
      }
      if (!navigator.clipboard?.writeText) throw new Error('clipboard_unavailable');
      await navigator.clipboard.writeText(url);
      setShareState('copied');
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      try {
        if (!navigator.clipboard?.writeText) throw new Error('clipboard_unavailable');
        await navigator.clipboard.writeText(url);
        setShareState('copied');
      } catch {
        setShareState('failed');
      }
    } finally {
      setSharing(false);
    }
  };

  const languageLabel = languages.length ? languages.join(', ') : t('profile.notAdded');
  const degreeLabel = degrees.length ? degrees.join(', ') : t('profile.notAdded');
  const ratingLabel = ratingCount > 0 && ratingAvg !== null ? ratingAvg.toFixed(1) : '—';
  const shortcuts: Array<{ key: ShortcutKey; Icon: LucideIcon; href?: string; comingSoon?: boolean; disabled?: boolean }> = [
    { key: 'insights', Icon: BarChart3, comingSoon: true },
    { key: 'reviews', Icon: Star, href: publicVisible ? '/doctors/' + encodeURIComponent(slug) : undefined, disabled: !publicVisible },
    { key: 'community', Icon: MessageCircle, comingSoon: true },
    { key: 'settings', Icon: Settings, comingSoon: true },
  ];
  const shortcutCopy: Record<ShortcutKey, { title: string; hint: string }> = {
    insights: { title: t('profile.insights'), hint: t('profile.insightsHint') },
    reviews: { title: t('profile.reviews'), hint: t('profile.reviewsHint') },
    community: { title: t('profile.community'), hint: t('profile.communityHint') },
    settings: { title: t('profile.settings'), hint: t('profile.settingsHint') },
  };

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 pb-5 pt-2">
      <header className="flex items-center justify-between gap-3 rounded-b-[26px] bg-gradient-to-r from-[#EAF4FF] via-white to-[#F2F7FF] px-1 pb-3 pt-2">
        <Link href="/doctor" aria-label="Vytanexa Doctor Home" className="flex min-h-11 min-w-0 items-center gap-2">
          <Image src="/brand/vytanexa-symbol.svg" alt="" width={38} height={38} priority />
          <span className="text-[20px] font-extrabold tracking-tight text-[#1555A6]">Vytanexa</span>
        </Link>
        <div className="flex shrink-0 items-center gap-3">
          <Link href="/doctor/notifications" aria-label={t('profile.notifications')} className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[#DFE9FF] bg-white text-[#10234C] shadow-sm">
            <Bell className="h-[22px] w-[22px]" aria-hidden />
            <NotificationBadge className="absolute right-0 top-0" />
          </Link>
          <UserAvatar src={photoUrl} name={name} className="h-10 w-10 text-[14px] ring-2 ring-white shadow-sm" />
        </div>
      </header>

      <section>
        <h1 className="text-[27px] font-extrabold tracking-tight text-[#0E1B3C]">{t('profile.myProfile')}</h1>
        <p className="mt-0.5 text-[13px] text-[#405477]">{t('profile.subtitle')}</p>
      </section>

      <section className="rounded-[24px] border border-[#DDE8FF] bg-gradient-to-br from-[#F3F8FF] via-white to-[#EAF2FF] p-4 shadow-[0_4px_18px_rgba(37,99,235,0.07)]">
        <div className="flex items-start gap-3">
          <div className="relative shrink-0">
            <UserAvatar src={photoUrl} name={name} className="h-[86px] w-[86px] text-[28px] ring-4 ring-white shadow-md" />
            {status === 'verified' && !registrationUnverified && (
              <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white">
                <CheckCircle2 className="h-4 w-4" aria-hidden />
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="break-words text-[19px] font-extrabold leading-tight text-[#10234C]">{name}</h2>
              {status === 'verified' && !registrationUnverified && <BadgeCheck className="h-5 w-5 shrink-0 text-[#1763D1]" aria-label={t('profile.verified')} />}
            </div>
            <p className="mt-1 text-[13px] font-medium text-[#42577D]">{specialty || t('profile.notAdded')}</p>
            {degrees.length > 0 && <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-4 text-[#405477]"><GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[#1555A6]" aria-hidden /><span>{degrees.join(', ')}</span></p>}
            {experienceYears > 0 && <p className="mt-1.5 text-[11px] font-medium text-[#405477]">{t('profile.experience', { years: experienceYears })}</p>}
            <span className={'mt-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ' + STATUS_STYLE[status]}>
              {status === 'verified' ? <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> : null}{statusLabel}
            </span>
          </div>
          <Link href="/doctor/profile/edit" aria-label={t('profile.edit')} className="flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[#C9DBFF] bg-white/90 px-2.5 text-[11px] font-bold text-[#1555A6] shadow-sm">
            <Pencil className="h-3.5 w-3.5" aria-hidden />{t('profile.editShort')}
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-3 divide-x divide-[#D6E3FF] rounded-2xl border border-white/80 bg-white/75 py-3">
          <div className="px-2 text-center">
            <Eye className="mx-auto h-5 w-5 text-[#3282E9]" aria-hidden />
            <p className="mt-1 text-[18px] font-extrabold tabular-nums text-[#10234C]">{new Intl.NumberFormat('en-IN').format(views)}</p>
            <p className="text-[10px] leading-4 text-[#536789]">{t('profile.views')}</p>
          </div>
          <div className="px-2 text-center">
            <Star className="mx-auto h-5 w-5 fill-amber-400 text-amber-400" aria-hidden />
            <p className="mt-1 text-[18px] font-extrabold tabular-nums text-[#10234C]">{ratingLabel}</p>
            <p className="text-[10px] leading-4 text-[#536789]">{ratingCount > 0 ? t('profile.reviewCount', { count: ratingCount }) : t('profile.noReviewsYet')}</p>
          </div>
          <div className="px-2 text-center">
            <Users className="mx-auto h-5 w-5 text-[#3282E9]" aria-hidden />
            <p className="mt-1 text-[14px] font-extrabold text-[#10234C]">{t('profile.comingSoon')}</p>
            <p className="text-[10px] leading-4 text-[#536789]">{t('profile.patientsReached')}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => void shareProfile()} disabled={!publicVisible || sharing} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-[#C9DBFF] bg-white px-3 text-[12px] font-bold text-[#1555A6] disabled:cursor-not-allowed disabled:opacity-45">
            <Share2 className="h-4 w-4" aria-hidden />{sharing ? '…' : t('profile.share')}
          </button>
          {publicVisible ? (
            <Link href={'/doctors/' + encodeURIComponent(slug)} className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-[#155EEF] px-3 text-center text-[12px] font-bold text-white shadow-sm active:bg-[#124CC2]">{t('profile.viewPublic')}</Link>
          ) : (
            <span className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-slate-100 px-3 text-center text-[11px] font-semibold text-slate-500">{t('profile.publicUnavailable')}</span>
          )}
        </div>
        {shareState === 'copied' && <p role="status" className="mt-2 text-center text-[11px] font-medium text-emerald-700">{t('profile.shareCopied')}</p>}
        {shareState === 'failed' && <p role="alert" className="mt-2 text-center text-[11px] font-medium text-rose-700">{t('profile.shareFailed')}</p>}
      </section>

      <section className={'flex items-center gap-3 rounded-2xl border p-4 ' + (publicVisible ? 'border-emerald-100 bg-gradient-to-r from-[#E8F9F1] to-[#F4FCF8]' : 'border-[#DCE7FF] bg-gradient-to-r from-[#EEF5FF] to-white')}>
        <span className={'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ' + (publicVisible ? 'bg-emerald-100 text-emerald-700' : 'bg-[#DCEAFF] text-[#1763D1]')}>
          {publicVisible ? <CheckCircle2 className="h-7 w-7" aria-hidden /> : <BadgeCheck className="h-7 w-7" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-[#42577D]">{t('profile.statusTitle')}</p>
          <p className="mt-0.5 text-[16px] font-extrabold text-[#10234C]">{publicVisible ? t('profile.live') : hidden ? t('profile.hiddenTitle') : statusLabel}</p>
          <p className="mt-1 text-[11px] leading-4 text-[#536789]">{statusDescription}</p>
        </div>
        <span className={'shrink-0 rounded-full px-3 py-1.5 text-[10px] font-bold ' + (publicVisible ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600')}>{publicVisible ? t('profile.active') : t('profile.notLive')}</span>
      </section>

      <section className="rounded-2xl border border-[#DCE7FF] bg-white p-4 shadow-[0_2px_10px_rgba(29,78,216,0.04)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#1763D1]"><BarChart3 className="h-5 w-5" aria-hidden /></span>
            <h2 className="text-[14px] font-extrabold text-[#10234C]">{t('profile.completenessTitle')}</h2>
          </div>
          <span className="text-[23px] font-extrabold tabular-nums text-[#10234C]">{completeness}%</span>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#E9EFFA]" role="progressbar" aria-valuenow={completeness} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400" style={{ width: completeness + '%' }} />
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-[11px] leading-4 text-[#536789]">{t('profile.completenessHint')}</p>
          {completeness < 100 && <Link href="/doctor/profile/edit" className="shrink-0 text-[11px] font-bold text-[#1763D1]">{t('profile.completeNow')} →</Link>}
        </div>
      </section>

      <section className="rounded-2xl border border-[#DCE7FF] bg-gradient-to-r from-[#F2F7FF] via-white to-[#F6F9FF] p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-extrabold text-[#10234C]">{t('profile.performanceTitle')}</h2>
            <p className="mt-1 text-[11px] leading-4 text-[#536789]">{t('profile.performanceHint')}</p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1.5 text-[10px] font-bold text-slate-500">{t('profile.comingSoon')}</span>
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[17px] font-extrabold text-[#10234C]">{t('profile.about')}</h2>
          <Link href="/doctor/profile/edit" className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#DCE7FF] bg-white px-3 text-[11px] font-bold text-[#1763D1]">
            <Pencil className="h-3.5 w-3.5" aria-hidden />{t('profile.editShort')}
          </Link>
        </div>
        {bio ? (
          <div>
            <p className={'whitespace-pre-line text-[13px] leading-6 text-[#425477] ' + (expandedBio ? '' : 'line-clamp-4')}>{bio}</p>
            {bio.length > 180 && <button type="button" onClick={() => setExpandedBio((value) => !value)} className="mt-1 min-h-8 text-[12px] font-bold text-[#155EEF]">{expandedBio ? t('profile.readLess') : t('profile.readMore')}</button>}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#D4E1F6] bg-[#F8FBFF] p-3 text-[12px] text-slate-500">{t('profile.noBio')} <Link href="/doctor/profile/edit" className="ml-1 font-bold text-[#155EEF]">{t('profile.completeNow')}</Link></div>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#1763D1]"><BookOpen className="h-4 w-4" aria-hidden /></span>
          <h2 className="text-[16px] font-extrabold text-[#10234C]">{t('profile.professionalInfo')}</h2>
        </div>
        <div className="overflow-hidden rounded-2xl border border-[#DCE7FF] bg-white">
          <InfoRow Icon={GraduationCap} label={t('profile.qualifications')} value={degreeLabel} />
          <InfoRow Icon={Languages} label={t('profile.languages')} value={languageLabel} />
          <InfoRow Icon={Wallet} label={t('profile.consultationFee')} value={feeLabel} />
          <InfoRow Icon={Clock3} label={t('profile.experienceLabel')} value={experienceYears > 0 ? t('profile.experience', { years: experienceYears }) : t('profile.notAdded')} last />
        </div>
        {languages.length > 0 && <div className="flex flex-wrap gap-2 px-1 pt-1">{languages.map((language) => <span key={language} className="rounded-full border border-[#DCE7FF] bg-[#F4F8FF] px-3 py-1.5 text-[11px] font-semibold text-[#26446F]">{language}</span>)}</div>}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Building2 className="h-5 w-5 text-[#1555A6]" aria-hidden /><h2 className="text-[16px] font-extrabold text-[#10234C]">{t('profile.myChambers')} ({activeChambers})</h2></div>
          <Link href="/doctor/chambers" className="shrink-0 text-[12px] font-bold text-[#155EEF]">{t('profile.manageAll')} →</Link>
        </div>
        {chamberCards.length > 0 ? (
          <div className="space-y-2.5">
            {chamberCards.map((chamber) => {
              const schedule = formatSchedule(chamber.schedule, dayLabels);
              return (
                <Link key={chamber.id} href="/doctor/chambers" className="flex gap-3 rounded-2xl border border-[#DCE7FF] bg-white p-3 shadow-[0_2px_9px_rgba(29,78,216,0.04)] transition-colors hover:bg-[#F8FBFF]">
                  <span className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#EAF4FF] to-[#DCEBFF] text-[#1763D1]"><Building2 className="h-9 w-9" strokeWidth={1.6} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[13px] font-bold text-[#10234C]">{chamber.chamber_name}</span>
                      <span className={'rounded-full px-2 py-0.5 text-[9px] font-bold ' + (chamber.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600')}>{chamber.is_active ? t('profile.active') : t('profile.inactive')}</span>
                    </span>
                    <span className="mt-1 flex items-start gap-1.5 text-[11px] leading-4 text-[#536789]"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /><span className="line-clamp-2">{chamber.address_line}</span></span>
                    <span className="mt-1 flex items-start gap-1.5 text-[11px] leading-4 text-[#536789]"><Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /><span className="line-clamp-2">{schedule || t('profile.noTiming')}</span></span>
                    {chamber.consultation_fee !== null && <span className="mt-1 block text-[11px] font-semibold text-[#1555A6]">{rupees(chamber.consultation_fee)}</span>}
                  </span>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#1763D1]" aria-hidden />
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#D4E1F6] bg-white p-4 text-center">
            <Building2 className="mx-auto h-8 w-8 text-[#8BA9D7]" aria-hidden />
            <p className="mt-2 text-[13px] font-semibold text-[#263D62]">{t('profile.noChambers')}</p>
            <Link href="/doctor/chambers" className="mt-2 inline-flex min-h-10 items-center justify-center rounded-xl bg-[#155EEF] px-4 text-[12px] font-bold text-white">{t('profile.addChamber')}</Link>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-[16px] font-extrabold text-[#10234C]">{t('profile.tools')}</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {shortcuts.map((item) => (
            <ShortcutCard
              key={item.key}
              Icon={item.Icon}
              title={shortcutCopy[item.key].title}
              hint={shortcutCopy[item.key].hint}
              href={item.href}
              comingSoon={item.comingSoon}
              disabled={item.disabled}
              comingSoonLabel={t('profile.comingSoon')}
              unavailableLabel={t('profile.unavailable')}
            />
          ))}
        </div>
      </section>

      <div className="rounded-2xl border border-[#DCE7FF] bg-white p-4"><BackToUserModeButton /></div>
    </main>
  );
}
