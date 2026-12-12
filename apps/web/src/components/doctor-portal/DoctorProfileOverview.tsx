'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Building2,
  Camera,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock3,
  Crop,
  Eye,
  EyeOff,
  GraduationCap,
  Image as ImageIcon,
  IndianRupee,
  Languages,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  Star,
  Stethoscope,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { PhotoUploader } from '@/components/doctor-portal/PhotoUploader';
import type { ChamberEditData, Day } from '@/lib/doctor-edit';
import type { DoctorOverview } from '@/lib/queries/doctor-overview';
import { DrName, OverviewHeader, ShareButton, compactNumber, feeSummary, rupees } from '@/components/doctor-portal/overview-ui';

type Props = DoctorOverview & { name: string };

const CARD = 'overflow-hidden rounded-[24px] border border-neutral-200/80 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)]';

function SectionTitle({ title }: { title: string }) {
  const t = useT('doctorPortal');
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[18px] font-semibold tracking-tight text-neutral-950">{title}</h2>
      <Link
        href="/doctor/profile/edit"
        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-dp-line bg-white px-3.5 text-[13px] font-semibold text-dp-primary shadow-[0_1px_4px_rgba(15,23,42,0.05)] transition-colors hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary"
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden />
        {t('ref.edit')}
      </Link>
    </div>
  );
}

/** Compact single-line row for Professional Information: label left, value right, chevron to edit. */
function ProfessionalRow({ Icon, label, value, href, muted }: { Icon: LucideIcon; label: string; value: string; href: string; muted?: boolean }) {
  return (
    <Link
      href={href}
      className="group flex min-h-[52px] items-center gap-3 px-4 py-2 transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-dp-primary"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-dp-tint text-dp-primary">
        <Icon className="h-4 w-4" strokeWidth={1.9} aria-hidden />
      </span>
      <span className="min-w-0 flex-1 text-[14px] font-semibold leading-5 text-neutral-800">{label}</span>
      <span className={'max-w-[54%] truncate text-right text-[13.5px] leading-5 ' + (muted ? 'font-medium text-neutral-400' : 'font-semibold text-neutral-600')}>{value}</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

function formatClock(value: string): string {
  const parts = value.split(':');
  const hours = Number(parts[0]);
  if (!Number.isFinite(hours)) return value;
  return (hours % 12 || 12) + ':' + (parts[1] ?? '00') + (hours >= 12 ? ' PM' : ' AM');
}

/** "Mon, Wed, Fri · 4:00 PM – 7:00 PM": days sharing the same hours are listed once. */
function compactSchedule(schedule: ChamberEditData['schedule'], dayLabel: (day: Day) => string): string | null {
  if (!schedule?.length) return null;
  const order = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const groups = new Map<string, { days: string[]; open: string; close: string }>();
  for (const slot of [...schedule].sort((a, b) => order.indexOf(a.day) - order.indexOf(b.day))) {
    const key = slot.open + '-' + slot.close;
    const group = groups.get(key) ?? { days: [], open: slot.open, close: slot.close };
    group.days.push(dayLabel(slot.day));
    groups.set(key, group);
  }
  return [...groups.values()].map((g) => g.days.join(', ') + ' · ' + formatClock(g.open) + ' – ' + formatClock(g.close)).join(' · ');
}

/** Text-first chamber row for the profile: name, primary badge, address, hours, fee. */
function ProfileChamberRow({ chamber }: { chamber: ChamberEditData }) {
  const t = useT('doctorPortal');
  const hours = compactSchedule(chamber.schedule, (day) => t(`chambers.dayShort.${day}`));

  return (
    <Link
      href="/doctor/chambers"
      className="group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-dp-primary"
    >
      <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-dp-tint text-dp-primary">
        <Building2 className="h-5 w-5" strokeWidth={1.8} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="break-words text-[15px] font-semibold leading-5 text-neutral-900">{chamber.chamber_name}</span>
          {chamber.is_primary && (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">{t('ref.primaryChamber')}</span>
          )}
        </span>
        <span className="mt-1 flex items-start gap-1.5 text-[13px] leading-5 text-neutral-500">
          <MapPin className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="line-clamp-1">{chamber.address_line}</span>
        </span>
        {hours && (
          <span className="mt-0.5 flex items-start gap-1.5 text-[13px] leading-5 text-neutral-500">
            <Clock3 className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="line-clamp-1">{hours}</span>
          </span>
        )}
        {chamber.consultation_fee !== null && (
          <span className="mt-0.5 block text-[13px] leading-5 text-neutral-500">
            {t('ref.fee')}: <span className="font-semibold text-neutral-700">{rupees(chamber.consultation_fee)}</span>
          </span>
        )}
      </span>
      <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-neutral-400 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

/**
 * Doctor-facing profile: cover + overlapping avatar identity, a stats triplet,
 * Edit / Preview / Share actions, then About, Chambers. Mode switching and
 * settings live in the header hamburger menu, not on this page.
 */
export function DoctorProfileOverview(p: Props) {
  const t = useT('doctorPortal');
  const [bioOpen, setBioOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photoMode, setPhotoMode] = useState<'view' | 'update'>('view');
  // Elastic cover pull (neumorphic extrusion): dragging the blue cover at the
  // top bulges the surface down with resistance; releasing springs it back.
  const [pull, setPull] = useState(0);
  const [pulling, setPulling] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const pullStart = useRef<number | null>(null);

  useEffect(() => {
    setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  // Scroll-linked deformation: scrolling away from the top morphs the cover
  // surface (the pin video's elastic effect), scrolling back springs it flat.
  const [scrollPull, setScrollPull] = useState(0);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setScrollPull(Math.min(160, window.scrollY) * 0.3));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);
  const effectivePull = Math.max(pull, reducedMotion ? 0 : scrollPull);

  const onCoverPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    pullStart.current = e.clientY;
    setPulling(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture is a progressive enhancement for the drag.
    }
  };
  const onCoverPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pullStart.current === null) return;
    const dy = e.clientY - pullStart.current;
    setPull(dy <= 0 ? 0 : Math.min(56, dy * 0.45));
  };
  const endCoverPull = () => {
    pullStart.current = null;
    setPulling(false);
    setPull(0);
  };

  useEffect(() => {
    if (!photoOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPhotoOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [photoOpen]);

  const closePhoto = () => {
    setPhotoOpen(false);
    setPhotoMode('view');
  };
  const publicVisible = p.status === 'verified' && !p.hidden;
  const showVerified = p.status === 'verified' && !p.registrationUnverified;
  const fee = feeSummary(p.chambers);
  const feeText = !fee ? null : fee.min === fee.max ? rupees(fee.min) : rupees(fee.min) + ' – ' + rupees(fee.max);
  const publicHref = '/doctors/' + encodeURIComponent(p.slug);

  const sortedChambers = [...p.chambers].sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
  const activeChambers = sortedChambers.filter((c) => c.is_active);
  const chamberRows = activeChambers.slice(0, 2);
  const primaryChamber = activeChambers.find((c) => c.is_primary) ?? activeChambers[0];

  const headline = [p.specialty, p.degrees.length ? p.degrees.join(', ') : null].filter((v): v is string => Boolean(v)).join(' · ');
  const statusText = p.hidden
    ? t('profile.hidden')
    : p.status === 'verified'
      ? p.registrationUnverified
        ? t('profile.registrationReview')
        : t('ref.verifiedDoctor')
      : p.status === 'pending'
        ? t('profile.pending')
        : p.status === 'rejected'
          ? t('profile.rejected')
          : t('profile.suspended');
  const StatusIcon: LucideIcon = p.hidden ? EyeOff : showVerified ? ShieldCheck : Clock3;
  const statusIconClass = p.hidden ? 'text-neutral-400' : showVerified ? 'text-emerald-600' : 'text-amber-600';

  const registrationBase = [p.registrationCouncil, p.registrationNo].filter(Boolean).join(' ');

  const professionalRows: { Icon: LucideIcon; label: string; value: string; href: string; muted?: boolean }[] = [
    { Icon: Stethoscope, label: t('ref.speciality'), value: p.specialty || t('ref.notAdded'), href: '/doctor/profile/edit', muted: !p.specialty },
    { Icon: Languages, label: t('ref.languages'), value: p.languages.length ? p.languages.join(', ') : t('ref.notAdded'), href: '/doctor/profile/edit', muted: !p.languages.length },
    { Icon: IndianRupee, label: t('ref.fee'), value: feeText || t('ref.notAdded'), href: '/doctor/chambers', muted: !feeText },
    {
      Icon: Briefcase,
      label: t('ref.experience'),
      value: p.experienceYears > 0 ? t('ref.yearsPlus', { years: p.experienceYears }) : t('ref.notAdded'),
      href: '/doctor/profile/edit',
      muted: p.experienceYears <= 0,
    },
    { Icon: GraduationCap, label: t('ref.education'), value: p.degrees.length ? p.degrees.join(', ') : t('ref.notAdded'), href: '/doctor/profile/edit', muted: !p.degrees.length },
  ];

  const bioLong = (p.bio?.length ?? 0) > 220;
  const missingLabels = p.missing.map((k) => t(`home.missing.${k}`));

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-4 pb-6 pt-1 sm:px-5">
      <OverviewHeader slug={p.slug} hidden={p.hidden} publicVisible={publicVisible} />

      <section aria-label={t('ref.myProfile')} className="-mt-4">
        <div
          aria-hidden
          onPointerDown={onCoverPointerDown}
          onPointerMove={onCoverPointerMove}
          onPointerUp={endCoverPull}
          onPointerCancel={endCoverPull}
          style={{
            transform: `scaleY(${1 + effectivePull / 260})`,
            transformOrigin: 'top center',
            borderRadius: `24px 24px ${24 + effectivePull * 0.7}px ${24 + effectivePull * 0.7}px`,
            transition: pulling ? 'none' : 'transform 0.45s cubic-bezier(0.2, 1.45, 0.4, 1), border-radius 0.45s cubic-bezier(0.2, 1.45, 0.4, 1)',
          }}
          className="relative h-[104px] cursor-grab touch-pan-y overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0A3D91] via-dp-primary to-[#0E7C86] shadow-[0_8px_24px_rgba(23,99,209,0.25)] active:cursor-grabbing"
        >
          <span aria-hidden className="absolute -left-12 -top-20 h-44 w-44 rounded-full bg-white/10" />
          <span aria-hidden className="absolute -bottom-24 right-16 h-44 w-44 rounded-full bg-white/10" />
          <svg
            aria-hidden
            viewBox="0 0 220 80"
            fill="none"
            className="absolute -right-3 top-1/2 h-20 w-52 -translate-y-1/2 text-white/25"
          >
            <path d="M0 40h52l10-26 14 52 10-26h34l8-14 12 28 8-14h72" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <div className="relative z-10 flex justify-center px-4">
          <button
            type="button"
            onClick={() => {
              setPhotoMode('view');
              setPhotoOpen(true);
            }}
            aria-label={p.photoUrl ? t('photo.change') : t('photo.add')}
            title={p.photoUrl ? t('photo.change') : t('photo.add')}
            className="relative -mt-[52px] block h-[104px] w-[104px] rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2"
          >
            <UserAvatar src={p.photoUrl} name={p.name} className="h-[104px] w-[104px] text-[36px] ring-4 ring-white shadow-[0_8px_24px_rgba(15,23,42,0.18)]" />
            {showVerified && (
              <span className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full border-[3px] border-white bg-emerald-500 text-white shadow-sm">
                <BadgeCheck className="h-[17px] w-[17px]" aria-hidden />
              </span>
            )}
          </button>
        </div>

        <div className="px-6 text-center">
          <h1 className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-[25px] font-semibold leading-7 tracking-[-0.03em] text-neutral-950">
            <DrName name={p.name} />
            {showVerified && (
              <span aria-label={t('ref.verifiedDoctor')} title={t('ref.verifiedDoctor')}>
                <BadgeCheck className="h-5 w-5 fill-emerald-500 text-white" aria-hidden />
              </span>
            )}
          </h1>
          {headline && <p className="mx-auto mt-1 line-clamp-2 max-w-[340px] text-[14px] leading-5 text-neutral-600">{headline}</p>}
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[13px] font-medium leading-5 text-neutral-500">
            {p.experienceYears > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Briefcase className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
                {t('ref.yearsPlus', { years: p.experienceYears })}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <StatusIcon className={'h-4 w-4 shrink-0 ' + statusIconClass} aria-hidden />
              {statusText}
            </span>
            {registrationBase && (
              <span className="inline-flex items-center gap-1.5">
                <ClipboardList className={'h-4 w-4 shrink-0 ' + (p.registrationUnverified ? 'text-amber-600' : 'text-neutral-400')} aria-hidden />
                {registrationBase}
              </span>
            )}
          </div>
          {primaryChamber && (
            <p className="mt-1 flex items-center justify-center gap-1.5 text-[13px] leading-5 text-neutral-500">
              <MapPin className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
              <span className="line-clamp-1">{primaryChamber.address_line}</span>
            </p>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <div className="mx-auto grid w-full max-w-[330px] grid-cols-3 divide-x divide-neutral-200 px-2 pt-1" aria-label={t('ref.performance')}>
          <div className="px-2 text-center">
            <p className="text-[19px] font-bold leading-6 tabular-nums text-neutral-950">{compactNumber(p.views)}</p>
            <p className="mt-0.5 text-[11px] leading-4 text-neutral-500">{t('ref.profileViews')}</p>
          </div>
          <div className="px-2 text-center">
            <p className="flex items-center justify-center gap-1 text-[19px] font-bold leading-6 tabular-nums text-neutral-950">
              {p.ratingCount > 0 && p.ratingAvg !== null ? p.ratingAvg.toFixed(1) : '—'}
              {p.ratingCount > 0 && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden />}
            </p>
            <p className="mt-0.5 text-[11px] leading-4 text-neutral-500">{p.ratingCount > 0 ? `${t('dash.statRating')} · ${p.ratingCount}` : t('dash.ratingNone')}</p>
          </div>
          <div className="px-2 text-center">
            <p className="text-[19px] font-bold leading-6 tabular-nums text-neutral-950">{p.activeChambers}</p>
            <p className="mt-0.5 text-[11px] leading-4 text-neutral-500">{t('profile.chambers')}</p>
          </div>
        </div>

        <div className="flex items-stretch gap-2.5">
          <Link
            href="/doctor/profile/edit"
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-dp-action px-4 text-[15px] font-semibold text-white shadow-[0_4px_16px_rgba(21,94,239,0.28)] transition-colors hover:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2"
          >
            <Pencil className="h-4 w-4" aria-hidden />
            {t('ref.editProfile')}
          </Link>
          {publicVisible ? (
            <Link
              href={publicHref}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-neutral-100 px-4 text-[15px] font-semibold text-neutral-800 transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2"
            >
              <Eye className="h-[18px] w-[18px]" aria-hidden />
              {t('ref.previewPublic')}
            </Link>
          ) : (
            <button
              type="button"
              disabled
              title={t('profile.publicUnavailable')}
              className="flex h-11 flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-full bg-neutral-100 px-4 text-[15px] font-semibold text-neutral-400"
            >
              <Eye className="h-[18px] w-[18px]" aria-hidden />
              {t('ref.previewPublic')}
            </button>
          )}
          <ShareButton slug={p.slug} name={p.name} enabled={publicVisible} variant="square" />
        </div>

      </section>

      <section className="rounded-2xl border border-dp-line bg-dp-wash p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold leading-5 text-dp-ink">
              {t('ref.completenessTitle')} · {p.completeness}%
            </h2>
            {p.completeness < 100 ? (
              <p className="mt-1 text-[13px] leading-5 text-neutral-600">
                {t('home.missingTitle')}: {missingLabels.join(', ')}
              </p>
            ) : (
              <p className="mt-1 text-[13px] leading-5 text-neutral-600">{t('ref.completeBody')}</p>
            )}
          </div>
          {p.completeness < 100 && (
            <Link
              href="/doctor/profile/edit"
              className="inline-flex min-h-10 shrink-0 items-center gap-1 text-[13px] font-bold text-dp-primary transition-colors hover:text-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary"
            >
              {t('ref.completeNow')} <span aria-hidden>→</span>
            </Link>
          )}
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-neutral-200"
          role="progressbar"
          aria-label={t('ref.completenessTitle')}
          aria-valuenow={p.completeness}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-gradient-to-r from-dp-primary to-emerald-500 transition-[width] duration-500" style={{ width: p.completeness + '%' }} />
        </div>
      </section>

      <section className="space-y-2">
        <SectionTitle title={t('profile.about')} />
        {p.bio ? (
          <div>
            <p className={'whitespace-pre-line text-[14.5px] leading-6 text-neutral-700' + (bioOpen ? '' : ' line-clamp-4')}>{p.bio}</p>
            {bioLong && (
              <button
                type="button"
                onClick={() => setBioOpen((v) => !v)}
                aria-expanded={bioOpen}
                className="mt-0.5 inline-flex min-h-9 items-center gap-1 text-[13px] font-bold text-dp-primary transition-colors hover:text-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary"
              >
                {bioOpen ? t('ref.readLess') : t('ref.readMore')}
                <ChevronDown className={'h-4 w-4 transition-transform ' + (bioOpen ? 'rotate-180' : '')} aria-hidden />
              </button>
            )}
          </div>
        ) : (
          <Link
            href="/doctor/profile/edit"
            className="group inline-flex min-h-11 items-center gap-2 rounded-full text-[14px] font-semibold text-dp-primary transition-colors hover:text-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-dp-tint text-dp-primary">
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
            </span>
            {t('ref.noBio')}
          </Link>
        )}
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[18px] font-semibold tracking-tight text-neutral-950">{t('profile.professionalInfo')}</h2>
        <div className={CARD + ' divide-y divide-neutral-100'}>
          {professionalRows.map(({ Icon, label, value, href, muted }) => (
            <ProfessionalRow key={label} Icon={Icon} label={label} value={value} href={href} muted={muted} />
          ))}
        </div>
      </section>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700">
              <Building2 className="h-[17px] w-[17px]" aria-hidden />
            </span>
            <h2 className="text-[18px] font-semibold tracking-tight text-neutral-950">{t('ref.chambersTitle')}</h2>
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[12px] font-semibold tabular-nums text-neutral-600">{p.activeChambers}</span>
          </div>
          <Link
            href="/doctor/chambers"
            className="inline-flex min-h-10 shrink-0 items-center text-[13px] font-semibold text-dp-primary transition-colors hover:text-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary"
          >
            {t('ref.manageAll')}
          </Link>
        </div>
        {chamberRows.length > 0 ? (
          <div className={CARD + ' divide-y divide-neutral-100'}>{chamberRows.map((c) => <ProfileChamberRow key={c.id} chamber={c} />)}</div>
        ) : (
          <div className="rounded-[24px] border border-dashed border-neutral-300 bg-white p-5 text-center">
            <p className="text-[14px] font-medium text-neutral-700">{t('ref.noChambers')}</p>
            <Link
              href="/doctor/chambers"
              className="mt-3 inline-flex min-h-10 items-center rounded-full bg-dp-action px-4 text-[13px] font-semibold text-white transition-colors hover:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2"
            >
              {t('ref.addChamber')}
            </Link>
          </div>
        )}
      </section>

      {photoOpen && (
        <div role="dialog" aria-modal="true" aria-label={t('photo.title')} className="fixed inset-0 z-modal flex justify-center">
          <button type="button" aria-label={t('photo.close')} onClick={closePhoto} className="absolute inset-0 cursor-default bg-neutral-950/70" />
          <div className="relative flex h-full w-full max-w-[480px] flex-col bg-neutral-950 text-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-2">
              <h2 className="text-[17px] font-semibold">{t('photo.title')}</h2>
              <button
                type="button"
                aria-label={t('photo.close')}
                onClick={closePhoto}
                className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="h-6 w-6" aria-hidden />
              </button>
            </div>

            {photoMode === 'view' ? (
              <>
                <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-8">
                  <div className="aspect-square w-[min(320px,80vw)] overflow-hidden rounded-full bg-neutral-800 shadow-2xl">
                    <UserAvatar src={p.photoUrl} name={p.name} className="h-full w-full text-[110px]" />
                  </div>
                </div>
                <div className="shrink-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/40 px-3 py-1.5 text-[13px] font-medium text-white/90">
                      {publicVisible ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}
                      {publicVisible ? t('photo.visibleToPatients') : t('photo.onlyYou')}
                    </span>
                  </div>
                  <div className="mt-5 flex items-end justify-between">
                    <div className="flex items-end gap-6">
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        title={t('profile.comingSoon')}
                        className="flex min-w-14 cursor-not-allowed flex-col items-center gap-1.5 text-white/35"
                      >
                        <Crop className="h-7 w-7" strokeWidth={1.7} aria-hidden />
                        <span className="text-[13px] font-medium">{t('photo.crop')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoMode('update')}
                        className="flex min-w-14 flex-col items-center gap-1.5 rounded-lg text-white transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <Camera className="h-7 w-7" strokeWidth={1.7} aria-hidden />
                        <span className="text-[13px] font-medium">{t('photo.update')}</span>
                      </button>
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        title={t('profile.comingSoon')}
                        className="flex min-w-14 cursor-not-allowed flex-col items-center gap-1.5 text-white/35"
                      >
                        <ImageIcon className="h-7 w-7" strokeWidth={1.7} aria-hidden />
                        <span className="text-[13px] font-medium">{t('photo.frames')}</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      title={t('profile.comingSoon')}
                      className="flex min-w-14 cursor-not-allowed flex-col items-center gap-1.5 text-white/35"
                    >
                      <Trash2 className="h-7 w-7" strokeWidth={1.7} aria-hidden />
                      <span className="text-[13px] font-medium">{t('chambers.delete')}</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                <button
                  type="button"
                  onClick={() => setPhotoMode('view')}
                  className="mb-3 inline-flex min-h-11 items-center gap-1.5 rounded-full text-[14px] font-semibold text-white/85 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                  {t('ref.back')}
                </button>
                <PhotoUploader doctorId={p.doctorId} photoUrl={p.photoUrl} name={p.name} latest={p.latestPhoto} />
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
