'use client';

import { useState } from 'react';
import { Phone, MapPin as MapPinIcon } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { useT } from '@vytanexa/i18n/client';
import { useFormatter } from '@/lib/i18n-client';
import { ChamberPhotoStrip } from './ChamberPhotoStrip';
import { ChamberDayView } from './ChamberDayView';
import { chamberMapUrl } from '@/lib/chamber-map';
import { toChamberPhotos } from '@/lib/chamber-photos';
import type { DoctorDetail } from '@/lib/queries/doctor-detail';
import type { PublicEffectiveScheduleRow } from '@/lib/queries/doctor-schedule-public';
import { formatMinutes, istNow } from '@/lib/ist-time';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import {
  groupSchedule,
  getClosedDaysLabel,
  getChamberStatus,
  formatRanges,
  type ScheduleEntry,
} from '@/lib/chamber-schedule';

type Chamber = DoctorDetail['chambers'][number];

/**
 * Tab 2 — চেম্বার (Chambers) — VYTANEXA-BLUEPRINT.md § S07 Tab 2.
 * Uses the schedule grouping + live-status algorithm from
 * lib/chamber-schedule.ts.
 */
export function ChambersTab({ chambers, doctorId, effectiveSchedule, confirmedAt, regularSessionsFailed = false, doctorName, pageUrl }: { chambers: Chamber[]; doctorId: string; effectiveSchedule: PublicEffectiveScheduleRow[] | null; confirmedAt?: string | null; regularSessionsFailed?: boolean; doctorName: string; pageUrl: string }) {
  const t = useT('doctor.chambers');
  const tc = useT('common');
  const format = useFormatter();
  const dayLabels = tc.raw('day' as Parameters<typeof tc.raw>[0]) as Record<string, string>;
  const closedSuffix = tc('closedSuffix');
  const currentIst = istNow();
  const [chamberFilter, setChamberFilter] = useState<string | null>(null);

  const trackClick = (event_type: string, chamberId: string) => {
    fetch('/api/analytics', {
      method: 'POST',
      body: JSON.stringify({
        event_type,
        entity_type: 'doctor',
        entity_id: doctorId,
        metadata: { chamber_id: chamberId },
      }),
    }).catch(() => {});
  };

  if (chambers.length === 0) {
    return (
      <div className="px-6 py-10 text-center">
        <p className="text-[14px] text-neutral-500">
          {t('empty')}
        </p>
      </div>
    );
  }

  const sorted = [...chambers].sort((a, b) => {
    if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
    return a.display_order - b.display_order;
  });

  const shown = chamberFilter ? sorted.filter((c) => c.id === chamberFilter) : sorted;
  const chip = (active: boolean) =>
    `min-h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold ${
      active ? 'bg-brand-600 text-white' : 'border border-neutral-200 bg-white text-neutral-700'
    }`;

  return (
    <div className="px-4 py-3">
      {sorted.length > 1 && (
        <div role="group" aria-label={t('dayView.chamberFilter')} className="mb-3 flex gap-2 overflow-x-auto pb-1">
          <button type="button" aria-pressed={chamberFilter === null} className={chip(chamberFilter === null)} onClick={() => setChamberFilter(null)}>
            {t('dayView.allChambers')}
          </button>
          {sorted.map((c) => (
            <button key={c.id} type="button" aria-pressed={chamberFilter === c.id} className={chip(chamberFilter === c.id)} onClick={() => setChamberFilter(c.id)}>
              {c.chamber_name}
            </button>
          ))}
        </div>
      )}
      {effectiveSchedule !== null && (
        <ChamberDayView doctorName={doctorName} pageUrl={pageUrl} confirmedAt={confirmedAt} chambers={sorted} rows={effectiveSchedule} chamberId={chamberFilter} onCall={(id) => trackClick('call_click', id)} />
      )}
      <h2 className="mb-2 text-[14px] font-bold text-neutral-900">{t('dayView.allDetails')}</h2>
      {shown.map((chamber) => {
        const schedule = (chamber.schedule as unknown as ScheduleEntry[]) ?? [];
        const validSchedule = schedule.filter((s) => s && s.day && s.open && s.close);
        const grouped = groupSchedule(validSchedule, dayLabels);
        const closedLabel = getClosedDaysLabel(validSchedule, dayLabels, closedSuffix);
        const weeklyStatus = getChamberStatus(validSchedule, undefined, dayLabels);
        const effectiveToday = (effectiveSchedule ?? [])
          .filter((row) => row.chamber_id === chamber.id && row.on_date === currentIst.dateKey && row.is_available)
          .sort((a, b) => a.start_min - b.start_min);
        const activeToday = effectiveToday.find((row) => row.start_min <= currentIst.minutes && currentIst.minutes < row.end_min);
        const laterToday = effectiveToday.find((row) => row.start_min > currentIst.minutes);
        const nextVisit = (effectiveSchedule ?? [])
          .filter((row) => row.chamber_id === chamber.id && row.is_available &&
            (row.on_date > currentIst.dateKey || (row.on_date === currentIst.dateKey && row.start_min > currentIst.minutes)))
          .sort((a, b) => a.on_date.localeCompare(b.on_date) || a.start_min - b.start_min)[0];
        const status = effectiveSchedule === null
          ? weeklyStatus
          : activeToday
            ? { status: 'open_now' as const, closesAt: formatClock(formatMinutes(activeToday.end_min)) }
            : laterToday
              ? { status: 'opens_later' as const, opensAt: formatClock(formatMinutes(laterToday.start_min)) }
              : { status: 'closed' as const, nextOpenDay: nextVisit && nextVisit.on_date > currentIst.dateKey
                  ? format.dateTime(new Date(`${nextVisit.on_date}T12:00:00Z`), { weekday: 'short', timeZone: 'UTC' })
                  : weeklyStatus.status === 'closed' ? weeklyStatus.nextOpenDay : null };
        const oneDayUpdates = (effectiveSchedule ?? [])
          .filter((row) => row.chamber_id === chamber.id && row.source !== 'weekly')
          .sort((a, b) => a.on_date.localeCompare(b.on_date) || a.start_min - b.start_min);

        return (
          <div
            key={chamber.id}
            className="mb-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <h3 className="min-w-0 text-[15px] font-bold text-neutral-900 [overflow-wrap:anywhere]">
                🏥 {chamber.chamber_name}
              </h3>
              {chamber.is_primary && (
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] text-brand-600">
                  {t('primaryBadge')}
                </span>
              )}
            </div>

            <p className="mt-1.5 flex items-start gap-1.5 text-[13px] text-neutral-600">
              <MapPinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{chamber.address_line}</span>
            </p>

            <ChamberPhotoStrip photos={toChamberPhotos(chamber.chamber_photos)} chamberName={chamber.chamber_name} />

            {grouped.length === 0 && (
              <p className="mt-3 text-[13px] text-neutral-500">
                {regularSessionsFailed
                  ? t('timeLoadFailed')
                  : effectiveSchedule === null
                    ? t('timeNotAvailable')
                    : t('timeNotGiven')}
              </p>
            )}
            {grouped.length > 0 && (
              <div className="mt-3">
                <p className="text-[13px] font-semibold text-neutral-800">{t('scheduleLabel')}</p>
                {grouped.map((g) => (
                  <p key={g.days.join()} className="mt-0.5 text-[13px] text-neutral-700">
                    {g.daysLabel}: {formatRanges(g.ranges)}
                  </p>
                ))}
                {closedLabel && <p className="mt-0.5 text-[12px] text-neutral-400">{closedLabel}</p>}

                <span
                  className={`mt-2 inline-block rounded-full px-2.5 py-1 text-[12px] font-medium ${
                    status.status === 'open_now'
                      ? 'bg-life-50 text-life-700'
                      : status.status === 'opens_later'
                        ? 'bg-accent-50 text-accent-600'
                        : 'bg-neutral-100 text-neutral-500'
                  }`}
                >
                  {status.status === 'open_now' && t('status.openNow', { time: status.closesAt })}
                  {status.status === 'opens_later' && t('status.opensLater', { time: status.opensAt })}
                  {status.status === 'closed' &&
                    (status.nextOpenDay
                      ? t('status.closedNextDay', { day: status.nextOpenDay })
                      : t('status.closed'))}
                </span>
              </div>
            )}
            {effectiveSchedule !== null && oneDayUpdates.length > 0 && (
              <div className="mt-3 rounded-xl border border-amber-100 bg-amber-50/70 p-3">
                <p className="text-[12px] font-bold text-amber-950">{t('oneDayUpdates')}</p>
                <div className="mt-2 space-y-2">
                  {oneDayUpdates.map((row) => {
                    const dateLabel = format.dateTime(new Date(`${row.on_date}T12:00:00Z`), {
                      weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
                    });
                    const timeLabel = `${formatClock(formatMinutes(row.start_min))} – ${formatClock(formatMinutes(row.end_min))}`;
                    const label = row.source === 'cancelled'
                      ? t('updateCancelled')
                      : row.source === 'moved'
                        ? t('updateMoved')
                        : row.source === 'changed'
                          ? t('updateChanged')
                          : t('updateAdded');
                    const relatedTime = row.related_start_min != null && row.related_end_min != null
                      ? `${formatClock(formatMinutes(row.related_start_min))} – ${formatClock(formatMinutes(row.related_end_min))}`
                      : null;
                    const relatedText = row.related_chamber_name && relatedTime
                      ? row.source === 'moved'
                        ? t('updateMovedTo', { chamber: row.related_chamber_name, time: relatedTime })
                        : row.source === 'changed'
                          ? t('updateChangedFrom', { chamber: row.related_chamber_name, time: relatedTime })
                          : null
                      : null;
                    return (
                      <div key={`${row.on_date}:${row.source}:${row.start_min}`} className="flex items-start justify-between gap-3 text-[12px]">
                        <div className="min-w-0">
                          <p className="font-semibold text-amber-950">{dateLabel}</p>
                          <p className={row.is_available ? 'text-neutral-700' : 'text-rose-700 line-through'}>{timeLabel}</p>
                          {relatedText && <p className="mt-0.5 text-[11px] leading-4 text-amber-900">{relatedText}</p>}
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${row.is_available ? 'bg-white text-amber-900' : 'bg-rose-100 text-rose-700'}`}>{label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {chamber.updated_at && (
              <p className="mt-2 text-[11px] text-neutral-400">
                {t('updatedOn', { date: format.dateTime(new Date(chamber.updated_at)) })}
              </p>
            )}

            <div className="mt-3 flex items-center justify-between text-[13px]">
              {chamber.consultation_fee != null && (
                <span className="font-semibold text-neutral-900">
                  {t('visitFee', { fee: format.currency(chamber.consultation_fee) })}
                </span>
              )}
              <span className="text-neutral-600">📞 {chamber.phone}</span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <a
                href={`tel:${chamber.phone}`}
                onMouseDown={() => trackClick('call_click', chamber.id)}
                className="flex h-9 items-center justify-center gap-1 rounded-md bg-brand-600 text-[12px] font-semibold text-white"
              >
                <Phone className="h-3.5 w-3.5" /> {t('callShort')}
              </a>
              {chamber.whatsapp_number ? (
                <a
                  href={`https://wa.me/${chamber.whatsapp_number}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onMouseDown={() => trackClick('whatsapp_click', chamber.id)}
                  className="flex h-9 items-center justify-center gap-1 rounded-md bg-life-600 text-[12px] font-semibold text-white"
                >
                  <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp
                </a>
              ) : (
                <span />
              )}
              {chamberMapUrl(chamber) ? (
                <a
                  href={chamberMapUrl(chamber)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-9 items-center justify-center rounded-md border border-neutral-200 text-[12px] font-semibold text-neutral-700"
                >
                  {t('directions')}
                </a>
              ) : (
                <span />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
