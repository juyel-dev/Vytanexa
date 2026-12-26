'use client';

import { istNow, formatMinutes } from '@/lib/ist-time';
import { FRAME_RING, asPhotoFrame } from '@/lib/photo-frames';
import { useEffect, useState } from 'react';
import { ProfileTopBar } from '@/components/layout/ProfileTopBar';
import { initialsOf } from '@/lib/text-format';
import { Star, Calendar, Clock3, Phone, MapPin, ArrowRight } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { chamberMapUrl } from '@/lib/chamber-map';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { findCurrentOrNextAvailableVisit } from '@/lib/schedule-presentation';
import { compactDoctorDegrees } from '@/lib/doctor-profile-presentation';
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
    <div className="pb-8">
      <ProfileTopBar
        backHref="/doctors"
        backLabel={tc('goBack')}
        title={name}
        onShare={() => setShareOpen(true)}
        shareLabel={t('shareAriaLabel')}
        onMore={() => setMoreOpen(true)}
        moreLabel={tShared('moreOptions.title')}
      />

      {/* Compact identity header: doctor first, decorative treatment second. */}
      <div className="-mt-topbar relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-700 to-brand-800 px-4 pb-0 pt-14">
        <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border-[28px] border-white/[0.06]" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-white/[0.04] blur-2xl" />
        <div className="relative flex items-center gap-4 text-left">
          <div
            className={
              'relative flex h-[84px] w-[84px] shrink-0 items-center justify-center rounded-full text-2xl font-bold text-white shadow-lg ' +
              (frame === 'none' ? 'border-4 border-white bg-brand-500' : 'p-1 ' + FRAME_RING[frame])
            }
          >
            <span className={'flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-brand-500 ' + (frame === 'none' ? '' : 'border-[3px] border-white')}>
              {doctor.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={doctor.photo_url} alt={name} className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </span>
            {showsVerifiedBadge(doctor) && (
              <span
                role="img"
                aria-label={t('verifiedBadgeLabel')}
                title={t('verifiedBadgeLabel')}
                className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-brand-800 bg-life-600 text-[12px] text-white"
              >
                ✓
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-[20px] font-bold leading-tight text-white [overflow-wrap:anywhere]">{name}</h1>
            {specialty && <p className="mt-1 text-[14px] font-medium leading-5 text-white/95">{specialty}</p>}
            {compactDegrees.length > 0 && (
              <p className="mt-1 text-[12px] leading-4 text-white/75 [overflow-wrap:anywhere]">{compactDegrees.join(' · ')}</p>
            )}
            {doctor.rating_count > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('reviews')}
                aria-label={t('seeReviewsCount', { count: doctor.rating_count })}
                className="mt-2 inline-flex min-h-8 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/95 transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-accent-400 text-accent-400" aria-hidden />
                  <span className="font-bold tabular-nums">{doctor.rating_avg}</span>
                </span>
                <span aria-hidden="true" className="h-3 w-px bg-white/30" />
                <span className="underline decoration-white/50 underline-offset-2">
                  {t('seeReviewsCount', { count: doctor.rating_count })}
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="relative mt-3 flex flex-wrap items-center gap-2 pl-[100px]">
          {doctor.is_featured && (
            <span title={t('proTitle')} className="inline-flex min-h-7 items-center rounded-full border border-accent-300/45 bg-accent-400/15 px-3 py-1 text-[11px] font-bold tracking-wide text-white">PRO</span>
          )}
          <span className="inline-flex min-h-7 items-center rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-medium text-white/95">
            {t('experience', { years: doctor.experience_years })}
          </span>
          {doctor.rating_count >= 10 && (
            <span className="inline-flex min-h-7 items-center rounded-full border border-white/20 bg-white/[0.07] px-2.5 py-1 text-[11px] font-medium text-white/85">{t('popularBadge')}</span>
          )}
        </div>
        <div className="relative mt-2">
          <Link href="/verification" className="inline-flex min-h-9 items-center rounded-md pr-2 text-[12px] font-medium leading-5 text-white/85 underline decoration-white/50 underline-offset-4 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            {t('verifiedInfoLink')}
          </Link>
        </div>
        <div className="relative mt-2 flex min-h-[52px] items-center gap-3 border-t border-white/15 py-2">
          <div className="min-w-0 flex-1">
            <p
              className="truncate text-[10px] font-medium leading-4 tracking-[0.02em] text-white/65"
              title={doctor.registration_council || t('registrationLabel')}
            >
              {doctor.registration_council || t('registrationLabel')}
            </p>
            {doctor.registration_no && (
              <p className="mt-0.5 whitespace-nowrap text-[12px] font-semibold leading-4 tracking-wide text-white" title={doctor.registration_no}>
                {doctor.registration_no}
              </p>
            )}
          </div>
          <Link
            href={`/doctor/claim?doctor=${doctor.slug}`}
            className="ml-auto inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-md px-1 text-[11px] font-semibold text-white underline decoration-white/55 underline-offset-4 transition hover:text-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            rel="nofollow"
          >
            {tPortal('cta.isThisYou')}
          </Link>
        </div>
      </div>

      {lateMinutes && effectiveSchedule?.some((r) => r.on_date === now.dateKey && r.is_available && r.end_min > now.minutes) && (
        <div role="status" className="mx-4 mt-3 flex items-start gap-2 rounded-dp-sm border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] font-medium leading-5 text-amber-900">
          <Clock3 aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{t('availability.runningLate', { minutes: lateMinutes })}</span>
        </div>
      )}

      {/* Sticky tab bar */}
      <div role="group" aria-label={t('tabsLabel')} className="sticky top-topbar z-sticky flex overflow-x-auto overscroll-x-contain border-b border-neutral-200 bg-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TAB_KEYS.map((key) => (
          <button
            key={key}
            aria-pressed={activeTab === key}
            onClick={() => setActiveTab(key)}
            className={`min-h-12 min-w-max flex-1 shrink-0 whitespace-nowrap border-b-[3px] px-3 py-3 text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600 ${
              activeTab === key
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-neutral-500 hover:bg-brand-50 hover:text-neutral-800'
            }`}
          >
            {tabLabels[key]}
            {key === 'reviews' && doctor.rating_count > 0 && ` (${doctor.rating_count})`}
          </button>
        ))}
      </div>

      {activeTab === 'info' && (effectiveSchedule !== null || primaryChamber !== null) && (
        <section aria-labelledby="doctor-next-sitting" className="mx-4 mt-4 rounded-dp-lg border border-brand-100 bg-gradient-to-br from-brand-50 via-white to-white p-4 shadow-dp-rest">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="doctor-next-sitting" className="text-[13px] font-bold uppercase tracking-[0.08em] text-brand-800">
              {t('availability.nextSittingTitle')}
            </h2>
            {nextSitting && (
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${nextSittingIsNow ? 'bg-life-100 text-life-800' : 'bg-white text-brand-800'}`}>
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
