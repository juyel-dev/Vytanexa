'use client';

import { istNow } from '@/lib/ist-time';
import { FRAME_RING, asPhotoFrame } from '@/lib/photo-frames';
import { useEffect, useState } from 'react';
import { ProfileTopBar } from '@/components/layout/ProfileTopBar';
import { initialsOf } from '@/lib/text-format';
import { Star, Calendar, Clock3 } from 'lucide-react';
import Link from 'next/link';
import { useT } from '@vytanexa/i18n/client';
import { useLocalizedField, useFormatter, SPOKEN_LANGUAGE_LABELS } from '@/lib/i18n-client';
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
  const initials = initialsOf(name);
  const frame = asPhotoFrame((doctor as { photo_frame?: string }).photo_frame);
  const primaryChamber = doctor.chambers.find((c) => c.is_primary) ?? doctor.chambers[0];
  // One source of truth: derive from the chambers so the sticky bar never contradicts a chamber card.
  const chamberFees = doctor.chambers
    .map((c) => c.consultation_fee)
    .filter((f): f is number => f != null && f > 0);
  const feeMin = chamberFees.length ? Math.min(...chamberFees) : doctor.consultation_fee_min;
  const feeMax = chamberFees.length ? Math.max(...chamberFees) : doctor.consultation_fee_max;
  const feeText =
    feeMin != null && feeMin > 0
      ? feeMax && feeMax !== feeMin
        ? format.currencyRange(feeMin, feeMax)
        : format.currency(feeMin)
      : null;

  return (
    <div className="pb-24">
      <ProfileTopBar
        backHref="/doctors"
        backLabel={tc('goBack')}
        title={name}
        onShare={() => setShareOpen(true)}
        shareLabel={t('shareAriaLabel')}
        onMore={() => setMoreOpen(true)}
        moreLabel={tShared('moreOptions.title')}
      />

      {/* Hero — kept compact so it stays in the upper part of a phone screen. */}
      <div className="-mt-topbar bg-gradient-to-br from-brand-600 to-brand-700 px-5 pb-4 pt-14 text-center">
        <div
          className={
            'relative mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full text-2xl font-bold text-white shadow-lg ' +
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
              className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-life-600 text-[12px] text-white"
            >
              ✓
            </span>
          )}
        </div>

        <h1 className="mt-2 text-[22px] font-bold leading-tight text-white [overflow-wrap:anywhere]">{name}</h1>
        {specialty && <p className="text-[14px] text-white/90">{specialty}</p>}
        {doctor.degree.length > 0 && (
          <p className="text-[12px] text-white/75">{doctor.degree.slice(0, 3).join(', ')}</p>
        )}

        {doctor.rating_count > 0 && (
          <div className="mt-1 flex items-center justify-center gap-1">
            <Star className="h-4 w-4 fill-accent-400 text-accent-400" />
            <span className="text-[15px] font-bold text-white">{doctor.rating_avg}</span>
            <button
              onClick={() => setActiveTab('reviews')}
              className="inline-flex min-h-11 items-center px-2 text-[13px] text-white/90 underline underline-offset-2 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {t('seeReviewsCount', { count: doctor.rating_count })}
            </button>
          </div>
        )}

        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          {doctor.is_featured && (
            <span title={t('proTitle')} className="rounded-full border border-white/25 bg-white/15 px-3 py-1.5 text-[12px] font-semibold text-white">
              PRO
            </span>
          )}
          {doctor.rating_count >= 10 && (
            <span className="rounded-full border border-white/25 bg-white/15 px-3 py-1.5 text-[12px] font-semibold text-white">
              {t('popularBadge')}
            </span>
          )}
          <span className="rounded-full border border-white/25 bg-white/15 px-3 py-1.5 text-[12px] font-medium text-white">
            {t('experience', { years: doctor.experience_years })}
          </span>
        </div>
        <div className="flex justify-center">
          <Link href="/verification" className="inline-flex min-h-11 items-center text-[12px] text-white/80 underline underline-offset-2">
            {t('verifiedInfoLink')}
          </Link>
        </div>
      </div>

      {lateMinutes && effectiveSchedule?.some((r) => r.on_date === istNow().dateKey && r.is_available && r.end_min > istNow().minutes) && (
        <div role="status" className="mx-4 mt-3 flex items-start gap-2 rounded-dp-sm border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] font-medium leading-5 text-amber-900">
          <Clock3 aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{t('availability.runningLate', { minutes: lateMinutes })}</span>
        </div>
      )}

      {/* Trust strip */}
      {(doctor.registration_no || doctor.languages.length > 0) && (
        <div className="flex flex-wrap gap-x-4 gap-y-2 border-b border-neutral-100 bg-white px-4 py-3 text-[12px] leading-5 text-neutral-600">
          {doctor.registration_no && (
            <span>🏛️ {doctor.registration_council ? `${doctor.registration_council}: ` : 'Reg: '}{doctor.registration_no}</span>
          )}
          {doctor.languages.length > 0 && (
            <span>
              🗣️{' '}
              {doctor.languages
                .map((l) => SPOKEN_LANGUAGE_LABELS[l] ?? l)
                .join(', ')}
            </span>
          )}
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

      <p className="px-4 pb-28 pt-2 text-center text-[13px]">
        <Link href={`/doctor/claim?doctor=${doctor.slug}`} className="inline-flex min-h-11 items-center px-3 text-brand-700 underline underline-offset-2" rel="nofollow">
          {tPortal('cta.isThisYou')}
        </Link>
      </p>

      {/* Sticky bottom action bar */}
      <div data-install-bottom-surface className="fixed bottom-0 left-1/2 z-navbar flex min-h-[72px] w-full max-w-[480px] -translate-x-1/2 items-center justify-between gap-3 border-t border-neutral-200/80 bg-white/95 px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-dp-float backdrop-blur-xl">
        <div className="min-w-0">
          <p className="text-[12px] text-neutral-500">{t('visitFeeLabel')}</p>
          <p className="truncate text-[18px] font-bold text-neutral-900">{feeText ?? '—'}</p>
        </div>
        <button
          onClick={() => setAppointmentOpen(true)}
          className="flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-dp-md bg-brand-600 px-4 text-[14px] font-semibold text-white shadow-dp-rest transition duration-150 hover:bg-brand-700 hover:shadow-dp-raised active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
        >
          <Calendar className="h-4 w-4" /> {t('appointmentShort')}
        </button>
      </div>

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
