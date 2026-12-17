'use client';

import Link from 'next/link';
import { initialsOf } from '@/lib/text-format';
import { Star, Phone } from 'lucide-react';
import { WhatsAppIcon } from './WhatsAppIcon';
import type { Json } from '@vytanexa/database';
import { istNow, formatMinutes } from '@/lib/ist-time';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import type { PublicEffectiveScheduleRow } from '@/lib/queries/doctor-schedule-public';
import { useT } from '@vytanexa/i18n/client';
import { useLocalizedField } from '@/lib/i18n-client';
import { FavoriteToggle } from './FavoriteToggle';
import { showsVerifiedBadge } from '@/lib/doctor-verification';

export type DoctorCardData = {
  id: string;
  slug: string;
  name_translations: Json;
  photo_url: string | null;
  experience_years: number;
  rating_avg: number;
  rating_count: number;
  consultation_fee_min: number | null;
  consultation_fee_max: number | null;
  is_featured: boolean;
  verification_status: string;
  registration_unverified: boolean;
  whatsapp_number: string | null;
  categories: { name_translations: Json } | null;
  /** null means the availability lookup failed; [] means no public visit is scheduled today. */
  todaySchedule?: PublicEffectiveScheduleRow[] | null;
  /** Minutes the doctor said they are running late today; only shown while a visit is still ahead or on. */
  lateMinutes?: number | null;
};

/**
 * Doctor Card — VYTANEXA-BLUEPRINT.md § S06 "Doctor Card — Full
 * Variant" (pragmatic first implementation: this component is reused
 * across S04 Popular Doctors, and later S05/S06 results — some fields
 * from the full spec (live chamber availability chip, primary-chamber
 * location) are deferred until chambers are fetched alongside doctors
 * in the screens that need that; this version covers what's knowable
 * from the `doctors` table alone, which is everywhere this card is
 * used today).
 */
export function DoctorCard({ doctor }: { doctor: DoctorCardData }) {
  const t = useT('doctor');
  const tc = useT('common');
  const localize = useLocalizedField();
  const name = localize(doctor.name_translations);
  const specialty = doctor.categories
    ? localize(doctor.categories.name_translations)
    : '';
  const initials = initialsOf(name);
  const feeText =
    doctor.consultation_fee_min != null
      ? doctor.consultation_fee_max != null &&
        doctor.consultation_fee_max !== doctor.consultation_fee_min
        ? `₹${doctor.consultation_fee_min}-${doctor.consultation_fee_max}`
        : `₹${doctor.consultation_fee_min}`
      : null;
  const now = istNow();
  const todayVisits = doctor.todaySchedule?.filter((row) => row.on_date === now.dateKey && row.is_available) ?? [];
  const activeVisit = todayVisits.find((row) => row.start_min <= now.minutes && now.minutes < row.end_min);
  const nextVisit = todayVisits.find((row) => row.start_min > now.minutes);
  const availabilityLabel = doctor.todaySchedule == null
    ? null
    : activeVisit
      ? t('availability.openNow', { time: formatClock(formatMinutes(activeVisit.end_min)) })
      : nextVisit
        ? t('availability.opensLater', { time: formatClock(formatMinutes(nextVisit.start_min)) })
        : t('availability.closedToday');

  const lateMinutes = doctor.lateMinutes && (activeVisit || nextVisit) ? doctor.lateMinutes : null;

  return (
    <div className="relative mx-4 mb-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-card">
      {doctor.is_featured && (
        <span
          title={t('proTitle')}
          className="absolute -top-2 right-3 rounded-full bg-brand-600 px-2.5 py-0.5 text-[10px] font-bold text-white"
        >
          PRO
        </span>
      )}
      <div className="absolute right-1.5 top-1.5 z-dropdown">
        <FavoriteToggle entityType="doctor" entityId={doctor.id} />
      </div>
      <div className="flex gap-3">
        <div className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full bg-brand-50 text-xl font-bold text-brand-600 ring-2 ring-brand-100">
          {doctor.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- avatar-sized, next/image overhead not worth it here
            <img
              src={doctor.photo_url}
              alt={name}
              className="h-full w-full rounded-full object-cover"
            />
          ) : (
            initials
          )}
          {showsVerifiedBadge(doctor) && (
            <span
              role="img"
              aria-label={t('verifiedBadgeLabel')}
              title={t('verifiedBadgeLabel')}
              className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-life-600 text-[10px] text-white"
            >
              ✓
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 pr-8">
          <h3 className="truncate text-[17px] font-bold text-neutral-900">{name}</h3>
          {specialty && (
            <p className="text-[14px] font-medium text-brand-600">{specialty}</p>
          )}
          <p className="text-[13px] text-neutral-500">{t('experience', { years: doctor.experience_years })}</p>
          {availabilityLabel && (
            <p className="mt-1 inline-flex min-h-6 items-center rounded-full bg-[#EAF8F1] px-2.5 text-[11px] font-semibold text-[#16734D]">
              {availabilityLabel}
            </p>
          )}
          {lateMinutes && (
            <p className="mt-1 inline-flex min-h-6 items-center rounded-full bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-800">
              {t('availability.runningLate', { minutes: lateMinutes })}
            </p>
          )}
          {doctor.rating_count > 0 && (
            <div className="mt-1 flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-accent-500 text-accent-500" />
              <span className="text-[14px] font-bold text-neutral-800">
                {doctor.rating_avg}
              </span>
              <span className="text-[13px] text-neutral-500">
                ({t('reviewCount', { count: doctor.rating_count })})
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3.5 flex items-center gap-2 border-t border-neutral-100 pt-3">
        <div className="min-w-0 flex-1">
          {feeText ? (
            <>
              <p className="text-[11px] text-neutral-500">{t('cardFeeLabel')}</p>
              <p className="truncate text-[15px] font-bold text-neutral-900">{feeText}</p>
            </>
          ) : null}
        </div>
        {doctor.whatsapp_number && (
          <>
            <a
              href={`https://wa.me/${doctor.whatsapp_number}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-life-50 text-life-600"
            >
              <WhatsAppIcon className="h-5 w-5" />
            </a>
            {/* Card-level data only has whatsapp_number; real voice numbers live per chamber. Reused for tel: only when present. */}
            <a
              href={`tel:${doctor.whatsapp_number}`}
              aria-label={tc('call')}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600"
            >
              <Phone className="h-[18px] w-[18px]" />
            </a>
          </>
        )}
        <Link
          href={`/doctors/${doctor.slug}`}
          className="flex h-11 items-center justify-center rounded-full bg-brand-600 px-5 text-[13px] font-semibold text-white shadow-brand"
        >
          {tc('details')}
        </Link>
      </div>
    </div>
  );
}
