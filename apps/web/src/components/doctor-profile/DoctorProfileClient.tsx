'use client';

import { istNow, formatMinutes } from '@/lib/ist-time';
import { FRAME_RING, asPhotoFrame } from '@/lib/photo-frames';
import { useEffect, useState } from 'react';
import { ProfileTopBar } from '@/components/layout/ProfileTopBar';
import { initialsOf } from '@/lib/text-format';
import { Calendar, Clock3, Phone, MapPin, ArrowRight } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { chamberMapUrl } from '@/lib/chamber-map';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { findCurrentOrNextAvailableVisit } from '@/lib/schedule-presentation';
import { compactDoctorDegrees, hasLongNameWord } from '@/lib/doctor-profile-presentation';
import Link from 'next/link';
import { useT } from '@vytanexa/i18n/client';
import { useLocalizedField, useFormatter } from '@/lib/i18n-client';
import type { DoctorDetail } from '@/lib/queries/doctor-detail';
import type { PublicEffectiveScheduleRow } from '@/lib/queries/doctor-schedule-public';
import { showsVerifiedBadge } from '@/lib/doctor-verification';
import { InfoTab } from './InfoTab';
import { ChambersTab } from './ChambersTab';
import { HospitalsTab } from './HospitalsTab';
import { AppointmentSheet } from './AppointmentSheet';
import { ShareSheet } from '@/components/shared/ShareSheet';
import { ReviewsTab } from '@/components/shared/ReviewsTab';
import { MoreOptionsSheet } from '@/components/shared/MoreOptionsSheet';
import { DataReportSheet } from '@/components/shared/DataReportSheet';

type Review = {
  id: string;
  reviewer_name: string;
  rating: number;
  review_text: string;
  admin_reply: string | null;
  created_at: string;
};

const TAB_KEYS = ['info', 'chambers', 'reviews', 'hospitals'] as const;

function displayAddress(address: string): string {
  return address.split(',').map((part) => part.trim()).filter(Boolean).join(', ');
}

/**
 * Doctor Profile — VYTANEXA-BLUEPRINT.md § S07, the "most critical
 * page" per the spec's own framing. Client-side tab switching (not a
 * route change, per spec: "NOT route change — client state").
 */
export function DoctorProfileClient({
  doctor,
  reviews,
  pageUrl,
  effectiveSchedule,
  scheduleConfirmedAt,
  regularSessionsFailed = false,
  lateMinutes = null,
}: {
  doctor: DoctorDetail;
  reviews: Review[];
  pageUrl: string;
  effectiveSchedule: PublicEffectiveScheduleRow[] | null;
  scheduleConfirmedAt: string | null;
  /** True when the date-aware regular-hours read failed (RPC error). */
  regularSessionsFailed?: boolean;
  lateMinutes?: number | null;
}) {
  const localize = useLocalizedField();
  const t = useT('doctor');
  const tc = useT('common');
  const tShared = useT('shared');
  const tPortal = useT('doctorPortal');
  const format = useFormatter();
  const [now, setNow] = useState(() => istNow());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(istNow()), 60_000);
    return () => window.clearInterval(interval);
  }, []);
  const tabLabels = t.raw('tabs' as Parameters<typeof t.raw>[0]) as Record<string, string>;
  const [activeTab, setActiveTabRaw] = useState<(typeof TAB_KEYS)[number]>('info');
  const [appointmentOpen, setAppointmentOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  // A shared visit link (?tab=chambers) opens on the Chambers tab.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'chambers') setActiveTabRaw('chambers');
  }, []);
  const [moreOpen, setMoreOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const trackEvent = (event_type: string, metadata?: Record<string, unknown>) => {
    fetch('/api/analytics', {
      method: 'POST',
      body: JSON.stringify({ event_type, entity_type: 'doctor', entity_id: doctor.id, metadata }),
    }).catch(() => {});
  };

  const setActiveTab = (tab: (typeof TAB_KEYS)[number]) => {
    setActiveTabRaw(tab);
    trackEvent('tab_view', { tab });
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per doctor page view, not on every render
  useEffect(() => {
    trackEvent('doctor_view');
  }, [doctor.id]);

  const name = localize(doctor.name_translations);
  const specialty = doctor.categories
    ? localize(doctor.categories.name_translations)
    : '';
  // Keep the hero credentials scannable; Info retains the full qualifications.
  const compactDegrees = compactDoctorDegrees(doctor.degree);
  const longName = hasLongNameWord(name);
  const initials = initialsOf(name);
  const frame = asPhotoFrame((doctor as { photo_frame?: string }).photo_frame);
  const primaryChamber = doctor.chambers.find((c) => c.is_primary) ?? doctor.chambers[0] ?? null;
  const primaryWhatsapp = primaryChamber?.whatsapp_number ?? doctor.whatsapp_number;
  const primaryWhatsappIsChamber = Boolean(primaryChamber?.whatsapp_number);
  const nextSitting = effectiveSchedule
    ? findCurrentOrNextAvailableVisit(effectiveSchedule, now.dateKey, now.minutes)
    : null;
  const nextSittingChamber = nextSitting
    ? doctor.chambers.find((chamber) => chamber.id === nextSitting.chamber_id) ?? null
    : null;
  const nextSittingIsNow = Boolean(nextSitting
    && nextSitting.on_date === now.dateKey
    && nextSitting.start_min <= now.minutes
    && nextSitting.end_min > now.minutes);
  const nextSittingDate = nextSitting
    ? format.dateTime(new Date(`${nextSitting.on_date}T12:00:00Z`), {
        weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
      })
    : null;
  const nextSittingTime = nextSitting
    ? `${formatClock(formatMinutes(nextSitting.start_min))} – ${formatClock(formatMinutes(nextSitting.end_min))}`
    : null;
  const appointmentAction = (
    <button
      type="button"
      onClick={() => setAppointmentOpen(true)}
      className="inline-flex h-11 min-w-[104px] flex-1 items-center justify-center gap-1.5 rounded-dp-sm border border-neutral-200 bg-white px-3 text-[13px] font-semibold text-brand-800 transition hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
    >
      <Calendar className="h-4 w-4" aria-hidden />
      {t('availability.requestShort')}
    </button>
  );

  return (
    <div className="min-h-screen bg-[#EEF3FC] pb-8">
      <ProfileTopBar
        backHref="/doctors"
        backLabel={tc('goBack')}
        title={name}
        onShare={() => setShareOpen(true)}
        shareLabel={t('shareAriaLabel')}
        onMore={() => setMoreOpen(true)}
        moreLabel={tShared('moreOptions.title')}
        variant="doctor-hero"
      />

      {/* Doctor identity hero follows the approved Main-html.zip composition. */}
      <section className="-mt-16 relative overflow-hidden rounded-b-[32px] bg-[#0A328A] px-5 pb-16 pt-[86px] text-white min-[400px]:px-7">
        <div className={`relative flex gap-4 min-[400px]:flex-row min-[400px]:items-center min-[400px]:gap-6 ${longName ? 'flex-col-reverse items-start' : 'items-center'}`}>
          <div className={`flex min-w-0 flex-col gap-1.5 min-[400px]:w-auto min-[400px]:flex-1 ${longName ? 'w-full' : 'flex-1'}`}>
            <h1 className={`mb-1 font-extrabold leading-[1.12] tracking-[-0.02em] text-white [overflow-wrap:anywhere] ${longName ? 'text-[clamp(22px,5.5vw,28px)]' : 'text-[clamp(28px,8vw,40px)]'}`}>{name}</h1>
            {specialty && (
              <p className="text-[16px] font-bold leading-6 text-[#8FF0D0] min-[400px]:text-[18px] [overflow-wrap:anywhere]">{specialty}</p>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5 min-[400px]:text-[15px] text-[#CFDCFF]">
              {compactDegrees.length > 0 && <span>{compactDegrees.join(' · ')}</span>}
              {doctor.is_featured && (
                <span title={t('proTitle')} className="inline-flex items-center rounded-[8px] bg-[#FFD469] px-3 py-1 text-[13px] font-extrabold leading-4 text-[#3B2A00]">PRO</span>
              )}
            </div>
          </div>

          <div className="relative aspect-[148/176] w-[108px] min-[400px]:w-[clamp(120px,31vw,148px)] shrink-0">
            <div className={'h-full w-full overflow-hidden rounded-t-[74px] rounded-b-[24px] ' + (frame === 'none' ? 'bg-[#CFE0FF]' : 'bg-transparent p-1 ' + FRAME_RING[frame])}>
              <div className={'h-full w-full overflow-hidden rounded-t-[70px] rounded-b-[20px] bg-[#CFE0FF] ' + (frame === 'none' ? '' : 'border-[3px] border-white')}>
                {doctor.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={doctor.photo_url} alt={name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-3xl font-bold text-brand-800">{initials}</div>
                )}
              </div>
            </div>
            {showsVerifiedBadge(doctor) && (
              <span
                role="img"
                aria-label={t('verifiedBadgeLabel')}
                title={t('verifiedBadgeLabel')}
                className="absolute -right-1.5 bottom-[14px] flex h-[38px] w-[38px] items-center justify-center rounded-full border-[4px] border-[#0A328A] bg-[#0B7A55] text-[18px] font-extrabold text-white"
              >
                ✓
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Overlapping white metrics card with registration and ownership footer. */}
      <section className="relative z-[1] mx-4 -mt-10 min-[400px]:mx-6 rounded-[22px] bg-white text-[#0D1B3D] shadow-[0_14px_32px_rgba(10,50,138,0.16)] pb-4">
        <div className="grid grid-cols-3 py-4 text-center">
          <div className="flex min-w-0 flex-col items-center justify-center px-1.5">
            <div
              className="flex items-center justify-center gap-1 text-[24px] font-extrabold leading-[30px] tabular-nums"
            >
              <span className="text-[#E8A100]" aria-hidden>★</span>
              {doctor.rating_count > 0 ? (
                <span>{Number(doctor.rating_avg).toFixed(1)}</span>
              ) : (
                <><span aria-hidden>—</span><span className="sr-only">{t('unratedStatLabel')}</span></>
              )}
            </div>
            <span className="text-[13px] leading-[17px] text-[#52607F]">{t('ratingStatLabel')}</span>
          </div>
          <div className="flex min-w-0 flex-col items-center justify-center border-x border-[#DFE6F5] px-1.5">
            <span className="text-[24px] font-extrabold leading-[30px] tabular-nums">{doctor.experience_years > 0 ? `${doctor.experience_years}+` : '—'}</span>
            <span className="text-[13px] leading-[17px] text-[#52607F]">{t('yearsExperienceStatLabel')}</span>
          </div>
          <div className="flex min-w-0 flex-col items-center justify-center px-1.5">
            <span className="text-[24px] font-extrabold leading-[30px] tabular-nums">{doctor.rating_count}</span>
            <button
              type="button"
              onClick={() => setActiveTab('reviews')}
              aria-label={doctor.rating_count > 0 ? t('seeReviewsCount', { count: doctor.rating_count }) : undefined}
              className="-mb-[13px] -mt-[11px] min-h-11 min-w-11 px-2 text-[13px] font-bold leading-[17px] text-[#0B46B5] underline"
            >
              {doctor.rating_count > 0 ? t('seeReviewsStatLabel') : tabLabels.reviews}
            </button>
          </div>
        </div>

        <div className="mx-4 flex flex-wrap items-center justify-between gap-x-3 rounded-[14px] bg-[#EEF3FC] px-4 py-3">
          <div className="min-w-[150px] flex-1">
            <p className="text-[12px] leading-4 text-[#52607F]" title={doctor.registration_council || t('registrationLabel')}>
              {doctor.registration_council || t('registrationLabel')}
            </p>
            <p className="text-[16px] font-extrabold leading-6 tracking-[0.02em] text-[#0D1B3D] [overflow-wrap:anywhere] min-[400px]:text-[18px]">
              {doctor.registration_no || '—'}
            </p>
          </div>
          <Link
            href={'/doctor/claim?doctor=' + doctor.slug}
            className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-[12px] font-bold leading-4 text-[#0B46B5] underline min-[400px]:text-[13px]"
            rel="nofollow"
          >
            {tPortal('cta.isThisYou')}
          </Link>
        </div>
      </section>

      <div className="flex min-h-[60px] items-center justify-center px-4">
        <Link
          href="/verification"
          className="inline-flex min-h-11 items-center text-center text-[14px] font-semibold leading-5 text-[#0B46B5] underline"
        >
          <span aria-hidden className="mr-1">ⓘ</span>{t('verifiedInfoLink')}
        </Link>
      </div>

      {lateMinutes && effectiveSchedule?.some((r) => r.on_date === now.dateKey && r.is_available && r.end_min > now.minutes) && (
        <div role="status" className="mx-4 mb-3 min-[400px]:mx-6 flex items-start gap-2 rounded-dp-sm border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] font-medium leading-5 text-amber-900">
          <Clock3 aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{t('availability.runningLate', { minutes: lateMinutes })}</span>
        </div>
      )}

      {/* Four-section navigation card from the approved reference. */}
      <div role="group" aria-label={t('tabsLabel')} className="mx-4 mb-[18px] grid grid-cols-[repeat(4,minmax(max-content,1fr))] gap-1 rounded-2xl bg-white p-[5px] min-[400px]:mx-6">
        {TAB_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={activeTab === key}
            onClick={() => setActiveTab(key)}
            className={`flex min-h-11 min-w-0 items-center justify-center rounded-xl px-1 text-[11px] min-[400px]:px-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600 min-[400px]:text-[14px] ${
              activeTab === key
                ? 'bg-[#0A328A] font-bold text-white'
                : 'bg-transparent font-semibold text-[#52607F] hover:bg-[#EEF3FC] hover:text-[#0D1B3D]'
            }`}
          >
            <span className="truncate">
              {tabLabels[key]}
              {key === 'reviews' && doctor.rating_count > 0 && ` (${doctor.rating_count})`}
            </span>
          </button>
        ))}
      </div>

      {activeTab === 'info' && (effectiveSchedule !== null || primaryChamber !== null) && (
        <section aria-labelledby="doctor-next-sitting" className="mx-4 mt-4 min-[400px]:mx-6 rounded-dp-lg border border-brand-100 bg-gradient-to-br from-brand-50 via-white to-white p-4 shadow-dp-rest">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="doctor-next-sitting" className="text-[13px] font-bold uppercase tracking-[0.08em] text-brand-800">
              {t('availability.nextSittingTitle')}
            </h2>
            {nextSitting && (
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${nextSittingIsNow ? 'bg-life-100 text-life-800' : 'bg-brand-50 text-brand-800 ring-1 ring-brand-100'}`}>
                {nextSittingIsNow ? t('availability.listedNow') : t('availability.nextSitting')}
              </span>
            )}
          </div>

          {effectiveSchedule === null ? (
            <>
              <p className="mt-2 text-[14px] leading-6 text-neutral-700">{t('chambers.timeLoadFailed')}</p>
              {primaryChamber && (
                <p className="mt-2 text-[14px] font-semibold capitalize text-neutral-900">{primaryChamber.chamber_name}</p>
              )}
              {primaryChamber?.address_line && (
                <p className="mt-2 flex items-start gap-1.5 text-[13px] leading-5 text-neutral-600 capitalize [overflow-wrap:anywhere]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>{displayAddress(primaryChamber.address_line)}</span>
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {primaryChamber?.phone && (
                  <a href={`tel:${primaryChamber.phone}`} onClick={() => trackEvent('call_click', { chamber_id: primaryChamber.id, source: 'schedule_unavailable' })} className="inline-flex h-11 min-w-[104px] flex-1 items-center justify-center gap-1.5 rounded-dp-sm bg-brand-600 px-3 text-[13px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                    <Phone className="h-4 w-4" aria-hidden /> {t('availability.callChamber')}
                  </a>
                )}
                {primaryWhatsapp && (
                  <a href={`https://wa.me/${primaryWhatsapp}`} target="_blank" rel="noopener noreferrer" onClick={() => trackEvent('whatsapp_click', { chamber_id: primaryChamber?.id ?? null, source: 'schedule_unavailable' })} className="inline-flex h-11 min-w-[116px] flex-1 items-center justify-center gap-1.5 rounded-dp-sm bg-life-600 px-3 text-[13px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-life-600 focus-visible:ring-offset-2">
                    <WhatsAppIcon className="h-4 w-4" /> WhatsApp
                  </a>
                )}
                {primaryChamber && chamberMapUrl(primaryChamber) && (
                  <a href={chamberMapUrl(primaryChamber)!} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 min-w-[104px] flex-1 items-center justify-center gap-1.5 rounded-dp-sm border border-neutral-200 bg-white px-3 text-[13px] font-semibold text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                    <MapPin className="h-4 w-4" aria-hidden /> {t('availability.directions')}
                  </a>
                )}
                {appointmentAction}
              </div>
            </>
          ) : nextSitting && nextSittingDate && nextSittingTime ? (
            <>
              <p className="mt-2 text-[21px] font-bold leading-tight tabular-nums text-neutral-950">{nextSittingTime}</p>
              <p className="mt-1 text-[15px] font-semibold capitalize text-neutral-900 [overflow-wrap:anywhere]">{nextSitting.chamber_name}</p>
              <p className="mt-1 flex items-start gap-1.5 text-[13px] leading-5 text-neutral-600">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>{nextSittingDate}</span>
              </p>
              {nextSittingChamber?.address_line && (
                <p className="mt-1 flex items-start gap-1.5 text-[13px] leading-5 text-neutral-600 capitalize [overflow-wrap:anywhere]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>{displayAddress(nextSittingChamber.address_line)}</span>
                </p>
              )}
              {nextSittingChamber?.consultation_fee != null && (
                <p className="mt-2 text-[13px] font-semibold text-neutral-900">
                  {t('availability.chamberFee', { fee: format.currency(nextSittingChamber.consultation_fee) })}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {nextSittingChamber?.phone && (
                  <a
                    href={`tel:${nextSittingChamber.phone}`}
                    onClick={() => trackEvent('call_click', { chamber_id: nextSittingChamber.id, source: 'next_sitting' })}
                    className="inline-flex h-11 min-w-[104px] flex-1 items-center justify-center gap-1.5 rounded-dp-sm bg-brand-600 px-3 text-[13px] font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
                  >
                    <Phone className="h-4 w-4" aria-hidden /> {t('availability.callChamber')}
                  </a>
                )}
                {(nextSittingChamber?.whatsapp_number || doctor.whatsapp_number) && (
                  <a
                    href={`https://wa.me/${nextSittingChamber?.whatsapp_number ?? doctor.whatsapp_number}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackEvent('whatsapp_click', { chamber_id: nextSitting.chamber_id, source: 'next_sitting' })}
                    aria-label={nextSittingChamber?.whatsapp_number ? t('availability.whatsappNamedChamber', { name: nextSittingChamber.chamber_name }) : t('availability.whatsappDoctor')}
                    className="inline-flex h-11 min-w-[116px] flex-1 items-center justify-center gap-1.5 rounded-dp-sm bg-life-600 px-3 text-[13px] font-semibold text-white transition hover:bg-life-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-life-600 focus-visible:ring-offset-2"
                  >
                    <WhatsAppIcon className="h-4 w-4" /> WhatsApp
                  </a>
                )}
                {nextSittingChamber && chamberMapUrl(nextSittingChamber) && (
                  <a
                    href={chamberMapUrl(nextSittingChamber)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-dp-sm border border-neutral-200 bg-white px-3 text-[13px] font-semibold text-neutral-700 transition hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
                  >
                    <MapPin className="h-4 w-4" aria-hidden /> {t('availability.directions')}
                  </a>
                )}
                {appointmentAction}
              </div>
            </>
          ) : (
            <>
              <p className="mt-2 text-[14px] leading-6 text-neutral-700">{t('availability.noFutureSittings')}</p>
              {primaryChamber && (
                <p className="mt-2 text-[14px] font-semibold capitalize text-neutral-900">{primaryChamber.chamber_name}</p>
              )}
              {primaryChamber?.address_line && (
                <p className="mt-2 flex items-start gap-1.5 text-[13px] leading-5 text-neutral-600 capitalize [overflow-wrap:anywhere]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span>{displayAddress(primaryChamber.address_line)}</span>
                </p>
              )}
              {primaryChamber?.consultation_fee != null && (
                <p className="mt-2 text-[13px] font-semibold text-neutral-900">
                  {t('availability.chamberFee', { fee: format.currency(primaryChamber.consultation_fee) })}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {primaryChamber?.phone && (
                  <a href={`tel:${primaryChamber.phone}`} onClick={() => trackEvent('call_click', { chamber_id: primaryChamber.id, source: 'no_future_sitting' })} className="inline-flex h-11 min-w-[104px] flex-1 items-center justify-center gap-1.5 rounded-dp-sm bg-brand-600 px-3 text-[13px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                    <Phone className="h-4 w-4" aria-hidden /> {t('availability.callChamber')}
                  </a>
                )}
                {primaryWhatsapp && (
                  <a href={`https://wa.me/${primaryWhatsapp}`} target="_blank" rel="noopener noreferrer" onClick={() => trackEvent('whatsapp_click', { chamber_id: primaryChamber?.id ?? null, source: 'no_future_sitting' })} aria-label={primaryWhatsappIsChamber ? t('availability.whatsappNamedChamber', { name: primaryChamber?.chamber_name ?? '' }) : t('availability.whatsappDoctor')} className="inline-flex h-11 min-w-[116px] flex-1 items-center justify-center gap-1.5 rounded-dp-sm bg-life-600 px-3 text-[13px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-life-600 focus-visible:ring-offset-2">
                    <WhatsAppIcon className="h-4 w-4" /> WhatsApp
                  </a>
                )}
                {primaryChamber && chamberMapUrl(primaryChamber) && (
                  <a href={chamberMapUrl(primaryChamber)!} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 min-w-[104px] flex-1 items-center justify-center gap-1.5 rounded-dp-sm border border-neutral-200 bg-white px-3 text-[13px] font-semibold text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                    <MapPin className="h-4 w-4" aria-hidden /> {t('availability.directions')}
                  </a>
                )}
                {appointmentAction}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('chambers')}
            className="mt-3 inline-flex min-h-10 items-center gap-1 text-[13px] font-semibold text-brand-800 underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            {t('availability.viewFullSchedule')} <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </section>
      )}

      {/* Tab content */}
      {activeTab === 'info' && <InfoTab doctor={doctor} />}
      {activeTab === 'chambers' && <ChambersTab chambers={doctor.chambers} doctorId={doctor.id} effectiveSchedule={effectiveSchedule} confirmedAt={scheduleConfirmedAt} regularSessionsFailed={regularSessionsFailed} doctorName={name} pageUrl={pageUrl} />}
      {activeTab === 'reviews' && (
        <ReviewsTab
          entityType="doctor"
          entityId={doctor.id}
          entityName={name}
          reviews={reviews}
          ratingAvg={doctor.rating_avg}
          ratingCount={doctor.rating_count}
        />
      )}
      {activeTab === 'hospitals' && (
        <HospitalsTab
          links={doctor.doctor_hospital_links}
          onGoToChambers={() => setActiveTab('chambers')}
        />
      )}


      <AppointmentSheet
        open={appointmentOpen}
        onClose={() => setAppointmentOpen(false)}
        doctorId={doctor.id}
        doctorName={name}
        chambers={doctor.chambers}
        whatsappNumber={doctor.whatsapp_number}
        effectiveSchedule={effectiveSchedule}
      />
      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={name}
        subtitle={specialty}
        url={pageUrl}
        entityType="doctor"
        entityId={doctor.id}
      />
      <MoreOptionsSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        onReportClick={() => setReportOpen(true)}
      />
      <DataReportSheet
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        entityType="doctor"
        entityId={doctor.id}
      />
    </div>
  );
}
