'use client';

import { useEffect, useState } from 'react';
import { Building2, Phone, MapPin as MapPinIcon, ChevronDown } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { EmptyState } from '@/components/shared/EmptyState';
import { useT } from '@vytanexa/i18n/client';
import { useFormatter } from '@/lib/i18n-client';
import { ChamberPhotoStrip } from './ChamberPhotoStrip';
import { ChamberDayView } from './ChamberDayView';
import { chamberMapUrl } from '@/lib/chamber-map';
import { toChamberPhotos } from '@/lib/chamber-photos';
import type { DoctorDetail } from '@/lib/queries/doctor-detail';
import type { PublicEffectiveScheduleRow } from '@/lib/queries/doctor-schedule-public';
import { relatedScheduleChange, scheduleChangeKind } from '@/lib/schedule-presentation';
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
 * Patient-facing chamber information. Date-specific hours lead; recurring
 * details and older changes stay available behind a disclosure.
 */
export function ChambersTab({
  chambers,
  doctorId,
  effectiveSchedule,
  confirmedAt,
  regularSessionsFailed = false,
  doctorName,
  pageUrl,
}: {
  chambers: Chamber[];
  doctorId: string;
  effectiveSchedule: PublicEffectiveScheduleRow[] | null;
  confirmedAt?: string | null;
  regularSessionsFailed?: boolean;
  doctorName: string;
  pageUrl: string;
}) {
  const t = useT('doctor.chambers');
  const tc = useT('common');
  const format = useFormatter();
  const dayLabels = tc.raw('day' as Parameters<typeof tc.raw>[0]) as Record<string, string>;
  const closedSuffix = tc('closedSuffix');
  const [now, setNow] = useState(() => istNow());
  const [chamberFilter, setChamberFilter] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState(() => istNow().dateKey);

  useEffect(() => {
    const id = window.setInterval(() => setNow(istNow()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const trackClick = (event_type: string, chamberId: string) => {
    fetch('/api/analytics', {
      method: 'POST',
      keepalive: true,
      body: JSON.stringify({
        event_type,
        entity_type: 'doctor',
        entity_id: doctorId,
        metadata: { chamber_id: chamberId },
      }),
    }).catch(() => {});
  };

  if (chambers.length === 0) {
    return <EmptyState icon={Building2} title={t('empty')} />;
  }

  const sorted = [...chambers].sort((a, b) => {
    if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
    return a.display_order - b.display_order;
  });

  const selectedDateKey = selectedDay < now.dateKey ? now.dateKey : selectedDay;
  const shown = chamberFilter ? sorted.filter((chamber) => chamber.id === chamberFilter) : sorted;
  const filterButton = (active: boolean, wrap: boolean) =>
    `min-h-11 rounded-full px-4 py-2 text-[13px] font-semibold transition duration-150 active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 ${wrap ? 'max-w-full whitespace-normal break-words text-left' : 'shrink-0 whitespace-nowrap'} ${
      active ? 'bg-brand-600 text-white shadow-sm' : 'border border-neutral-200 bg-white text-neutral-700 hover:border-brand-300 hover:bg-brand-50'
    }`;

  return (
    <div className="px-4 py-4">
      {sorted.length > 1 && (
        <div className="mb-4">
          <p className="mb-2 text-[13px] font-semibold text-neutral-700">{t('chambersLabel')}</p>
          {sorted.length <= 3 ? (
            <div role="group" aria-label={t('chambersLabel')} className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={chamberFilter === null} className={filterButton(chamberFilter === null, true)} onClick={() => setChamberFilter(null)}>
                {t('dayView.allChambers')}
              </button>
              {sorted.map((chamber) => (
                <button key={chamber.id} type="button" aria-pressed={chamberFilter === chamber.id} className={filterButton(chamberFilter === chamber.id, true)} onClick={() => setChamberFilter(chamber.id)}>
                  {chamber.chamber_name}
                </button>
              ))}
            </div>
          ) : (
            <div className="relative -mx-4">
              <div role="group" aria-label={t('chambersLabel')} className="flex gap-2 overflow-x-auto overscroll-x-contain px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <button type="button" aria-pressed={chamberFilter === null} className={filterButton(chamberFilter === null, false)} onClick={() => setChamberFilter(null)}>
                  {t('dayView.allChambers')}
                </button>
                {sorted.map((chamber) => (
                  <button key={chamber.id} type="button" aria-pressed={chamberFilter === chamber.id} className={filterButton(chamberFilter === chamber.id, false)} onClick={() => setChamberFilter(chamber.id)}>
                    {chamber.chamber_name}
                  </button>
                ))}
              </div>
              <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-0 top-0 w-7 bg-gradient-to-l from-white to-transparent" />
            </div>
          )}
        </div>
      )}

      {effectiveSchedule !== null && (
        <ChamberDayView
          doctorName={doctorName}
          pageUrl={pageUrl}
          confirmedAt={confirmedAt}
          chambers={sorted}
          rows={effectiveSchedule}
          chamberId={chamberFilter}
          onCall={(id) => trackClick('call_click', id)}
          onSelectedDayChange={setSelectedDay}
        />
      )}

      <h2 className="mb-3 mt-5 text-[16px] font-bold text-neutral-900">{t('dayView.allDetails')}</h2>
      {shown.map((chamber) => {
        const schedule = (chamber.schedule as unknown as ScheduleEntry[]) ?? [];
        const validSchedule = schedule.filter((session) => session && session.day && session.open && session.close);
        const grouped = groupSchedule(validSchedule, dayLabels);
        const closedLabel = getClosedDaysLabel(validSchedule, dayLabels, closedSuffix);
        const weeklyStatus = getChamberStatus(validSchedule, undefined, dayLabels);

        const chamberRows = (effectiveSchedule ?? []).filter((row) => row.chamber_id === chamber.id);
        const selectedRows = chamberRows
          .filter((row) => row.on_date === selectedDateKey && row.is_available)
          .sort((a, b) => a.start_min - b.start_min || a.end_min - b.end_min);
        const selectedTimes = selectedRows.map((row) =>
          `${formatClock(formatMinutes(row.start_min))}–${formatClock(formatMinutes(row.end_min))}`,
        );
        const selectedDateLabel = format.dateTime(new Date(`${selectedDateKey}T12:00:00Z`), {
          weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
        });

        const futureVisit = chamberRows
          .filter((row) => row.is_available && (
            row.on_date > now.dateKey || (row.on_date === now.dateKey && row.start_min > now.minutes)
          ))
          .sort((a, b) => a.on_date.localeCompare(b.on_date) || a.start_min - b.start_min)[0];

        let statusText: string;
        let statusClass = 'bg-neutral-100 text-neutral-700';
        if (effectiveSchedule === null) {
          statusText = weeklyStatus.status === 'open_now' && weeklyStatus.closesAt
            ? t('status.openNow', { time: weeklyStatus.closesAt })
            : weeklyStatus.status === 'opens_later' && weeklyStatus.opensAt
              ? t('status.opensLater', { time: weeklyStatus.opensAt })
              : weeklyStatus.status === 'closed' && weeklyStatus.nextOpenDay
                ? t('status.closedNextDay', { day: weeklyStatus.nextOpenDay })
                : t('status.closed');
        } else if (selectedDateKey !== now.dateKey) {
          statusText = selectedRows.length > 0
            ? t('status.selectedDay', { day: selectedDateLabel, times: selectedTimes.join(', ') })
            : t('status.selectedNoVisit', { day: selectedDateLabel });
          if (selectedRows.length > 0) statusClass = 'bg-brand-50 text-brand-800';
        } else {
          const remainingToday = chamberRows
            .filter((row) => row.on_date === now.dateKey && row.is_available)
            .sort((a, b) => a.start_min - b.start_min);
          const activeToday = remainingToday.find((row) => row.start_min <= now.minutes && now.minutes < row.end_min);
          const laterToday = remainingToday.find((row) => row.start_min > now.minutes);

          if (activeToday) {
            statusText = t('status.openNow', { time: formatClock(formatMinutes(activeToday.end_min)) });
            statusClass = 'bg-life-50 text-life-700';
          } else if (laterToday) {
            statusText = t('status.opensLater', { time: formatClock(formatMinutes(laterToday.start_min)) });
            statusClass = 'bg-accent-50 text-accent-700';
          } else if (futureVisit) {
            const nextDay = format.dateTime(new Date(`${futureVisit.on_date}T12:00:00Z`), {
              weekday: 'short', timeZone: 'UTC',
            });
            statusText = t('status.closedNextDay', { day: nextDay });
          } else {
            statusText = t('status.closed');
          }
        }

        const oneDayUpdates = chamberRows
          .filter((row) => row.source !== 'weekly')
          .sort((a, b) => a.on_date.localeCompare(b.on_date) || a.start_min - b.start_min || a.chamber_id.localeCompare(b.chamber_id));
        const hasFutureSchedule = chamberRows.some((row) => row.is_available && (
          row.on_date > now.dateKey || (row.on_date === now.dateKey && row.end_min > now.minutes)
        ));
        const mapUrl = chamberMapUrl(chamber);
        const updatedAt = chamber.updated_at
          ? format.dateTime(new Date(chamber.updated_at), { day: 'numeric', month: 'short', year: 'numeric' })
          : null;

        return (
          <article key={chamber.id} className="mb-4 rounded-dp-lg border border-neutral-200 bg-white p-4 shadow-dp-rest transition duration-200 ease-dp-out hover:shadow-dp-raised motion-reduce:transition-none">
            <div className="flex items-start justify-between gap-2">
              <h3 className="min-w-0 text-[15px] font-bold text-neutral-900 [overflow-wrap:anywhere]">{chamber.chamber_name}</h3>
              {chamber.is_primary && (
                <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">
                  {t('primaryBadge')}
                </span>
              )}
            </div>

            <p className="mt-2 flex items-start gap-2 text-[14px] leading-5 text-neutral-700">
              <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500" aria-hidden />
              <span className="min-w-0 [overflow-wrap:anywhere]">{chamber.address_line}</span>
            </p>
            {updatedAt && (
              <p className="mt-1 text-[13px] leading-5 text-neutral-700">
                {t('updatedOn', { date: updatedAt })}
              </p>
            )}

            <div className={`mt-3 rounded-dp-sm px-3 py-2.5 text-[13px] font-semibold leading-5 ${statusClass}`}>
              {statusText}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              {chamber.consultation_fee != null && (
                <span className="text-[14px] font-semibold text-neutral-900">
                  {t('visitFee', { fee: format.currency(chamber.consultation_fee) })}
                </span>
              )}
              <span className="text-[14px] font-semibold tabular-nums text-neutral-700">{chamber.phone}</span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {!hasFutureSchedule && (
                <>
                  <a
                    href={`tel:${chamber.phone}`}
                    onClick={() => trackClick('call_click', chamber.id)}
                    className="flex h-11 min-w-[100px] flex-1 items-center justify-center gap-1 rounded-dp-sm bg-brand-600 text-[13px] font-semibold text-white transition duration-150 hover:bg-brand-700 active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
                  >
                    <Phone className="h-3.5 w-3.5" aria-hidden /> {t('callShort')}
                  </a>
                  {mapUrl && (
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-11 min-w-[100px] flex-1 items-center justify-center rounded-dp-sm border border-neutral-200 bg-white text-[13px] font-semibold text-neutral-700 transition duration-150 hover:border-brand-300 hover:bg-brand-50 active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
                    >
                      {t('directions')}
                    </a>
                  )}
                </>
              )}
              {chamber.whatsapp_number && (
                <a
                  href={`https://wa.me/${chamber.whatsapp_number}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackClick('whatsapp_click', chamber.id)}
                  className="flex h-11 min-w-[100px] flex-1 items-center justify-center gap-1 rounded-dp-sm bg-life-600 text-[13px] font-semibold text-white transition duration-150 hover:bg-life-700 active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-life-600 focus-visible:ring-offset-2"
                >
                  <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp
                </a>
              )}
            </div>

            <details className="group mt-4 border-t border-neutral-100 pt-3">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-semibold text-brand-700 outline-none marker:hidden focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
                <span>{t('moreDetails')}</span>
                <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
              </summary>

              <div className="pt-2">
                <ChamberPhotoStrip photos={toChamberPhotos(chamber.chamber_photos)} chamberName={chamber.chamber_name} />

                <section className="mt-3">
                  <h4 className="text-[13px] font-bold text-neutral-800">{t('scheduleLabel')}</h4>
                  {grouped.length === 0 ? (
                    <p className="mt-1 text-[13px] leading-5 text-neutral-700">
                      {regularSessionsFailed
                        ? t('timeLoadFailed')
                        : effectiveSchedule === null
                          ? t('timeNotAvailable')
                          : t('timeNotGiven')}
                    </p>
                  ) : (
                    <>
                      {grouped.map((group) => (
                        <p key={group.days.join()} className="mt-1 text-[13px] leading-5 text-neutral-700">
                          {group.daysLabel}: {formatRanges(group.ranges)}
                        </p>
                      ))}
                      {closedLabel && <p className="mt-1 text-[13px] leading-5 text-neutral-600">{closedLabel}</p>}
                    </>
                  )}
                </section>

                {effectiveSchedule !== null && oneDayUpdates.length > 0 && (
                  <section className="mt-4 rounded-dp-sm border border-neutral-200 bg-neutral-50 p-3">
                    <h4 className="text-[13px] font-bold text-neutral-900">{t('oneDayUpdates')}</h4>
                    <div className="mt-2 space-y-3">
                      {oneDayUpdates.map((row) => {
                        const dateLabel = format.dateTime(new Date(`${row.on_date}T12:00:00Z`), {
                          weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
                        });
                        const timeLabel = `${formatClock(formatMinutes(row.start_min))} – ${formatClock(formatMinutes(row.end_min))}`;
                        const related = relatedScheduleChange(row);
                        const relatedTime = related
                          ? `${formatClock(formatMinutes(related.start_min))} – ${formatClock(formatMinutes(related.end_min))}`
                          : null;
                        const kind = scheduleChangeKind(row);
                        const label = kind === 'moved'
                          ? t('updateMoved')
                          : kind === 'changed'
                            ? t('updateChanged')
                            : kind === 'added'
                              ? t('updateAdded')
                              : t('updateCancelled');
                        const relatedText = relatedTime && related
                          ? related.kind === 'moved-to'
                            ? t('updateMovedTo', { chamber: related.chamber ?? '', time: relatedTime })
                            : related.kind === 'moved-from'
                              ? t('updateMovedFrom', { chamber: related.chamber ?? '', time: relatedTime })
                              : t('updateChangedFrom', { time: relatedTime })
                          : null;

                        return (
                          <div key={`${row.on_date}:${row.chamber_id}:${row.source}:${row.start_min}`} className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[13px] font-semibold text-neutral-900">{dateLabel}</p>
                              <p className={`mt-0.5 text-[13px] tabular-nums ${row.is_available ? 'text-neutral-800' : 'text-neutral-600 line-through'}`}>{timeLabel}</p>
                              {relatedText && <p className="mt-1 text-[13px] leading-5 text-neutral-700">{relatedText}</p>}
                            </div>
                            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${row.is_available ? 'bg-white text-neutral-800' : 'bg-neutral-200 text-neutral-700'}`}>{label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            </details>
          </article>
        );
      })}
    </div>
  );
}
