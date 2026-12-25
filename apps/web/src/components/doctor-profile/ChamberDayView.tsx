'use client';

import { useEffect, useRef, useState, type TouchEvent as ReactTouchEvent } from 'react';
import { CalendarDays, ChevronDown, Info, MapPin, Phone, Share2 } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { EmptyState } from '@/components/shared/EmptyState';
import { useT } from '@vytanexa/i18n/client';
import { useFormatter } from '@/lib/i18n-client';
import { chamberMapUrl } from '@/lib/chamber-map';
import { addDays, formatMinutes, istNow } from '@/lib/ist-time';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { chambersTabUrl, visitShareText, whatsappShareUrl } from '@/lib/visit-share';
import { clampDayKey, DAY_VIEW_DAYS, dayKeysInView, lastDayKey, shiftDayKey, visitsOn, visitState, type VisitState } from '@/lib/day-view';
import type { DoctorDetail } from '@/lib/queries/doctor-detail';
import type { PublicEffectiveScheduleRow } from '@/lib/queries/doctor-schedule-public';
import { findNextAvailableVisit, relatedScheduleChange, scheduleChangeKind } from '@/lib/schedule-presentation';

const STATE_STYLE: Record<VisitState, string> = {
  now: 'border border-life-200 bg-life-50 text-life-800',
  upcoming: 'border border-brand-100 bg-brand-50 text-brand-800',
  past: 'border border-neutral-200 bg-neutral-100 text-neutral-600',
  cancelled: 'border border-rose-200 bg-rose-100 text-rose-700',
};

const clock = (min: number) => formatClock(formatMinutes(min));

function displayAddress(address: string): string {
  return address.split(',').map((part) => part.trim()).filter(Boolean).join(', ');
}

export function ChamberDayView({
  chambers,
  rows,
  chamberId,
  onCall,
  onWhatsApp,
  confirmedAt,
  doctorName,
  pageUrl,
}: {
  chambers: DoctorDetail['chambers'];
  rows: PublicEffectiveScheduleRow[];
  /** null = every chamber. */
  chamberId: string | null;
  onCall: (chamberId: string) => void;
  onWhatsApp: (chamberId: string) => void;
  confirmedAt?: string | null;
  doctorName: string;
  pageUrl: string;
}) {
  const t = useT('doctor.chambers');
  const format = useFormatter();
  const [now, setNow] = useState(() => istNow());
  const [picked, setPicked] = useState<string | null>(null);
  const [expandedPastVisitKey, setExpandedPastVisitKey] = useState<string | null>(null);
  const dayStripRef = useRef<HTMLDivElement>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(istNow()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const today = now.dateKey;
  const last = lastDayKey(today);
  const day = clampDayKey(picked ?? today, today);
  const selectableDays = dayKeysInView(today);
  const hasSpecialChanges = rows.some((row) => selectableDays.includes(row.on_date) && row.source !== 'weekly' && (chamberId === null || row.chamber_id === chamberId));
  const visits = visitsOn(rows, day, chamberId);
  const nextVisit = findNextAvailableVisit(rows, day, today, now.minutes, chamberId);
  const nextChamber = nextVisit ? chambers.find((chamber) => chamber.id === nextVisit.chamber_id) ?? null : null;
  const dateLabel = format.dateTime(new Date(`${day}T12:00:00Z`), {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  });
  const showNextVisit = Boolean(nextVisit && (
    visits.length === 0
    || visits.every((visit) => !visit.is_available || (day === today && visitState(visit, now) === 'past'))
  ));

  useEffect(() => {
    setExpandedPastVisitKey(null);
    const selected = dayStripRef.current?.querySelector<HTMLButtonElement>(`[data-day="${day}"]`);
    selected?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'auto' });
  }, [day, chamberId]);

  const chooseDay = (nextDay: string) => {
    setPicked(nextDay);
  };

  const handleTimelineTouchStart = (event: ReactTouchEvent<HTMLDivElement>) => {
    const target = event.target;
    if (target instanceof Element && target.closest('a, button, input')) {
      swipeStartRef.current = null;
      return;
    }
    const touch = event.touches[0];
    if (touch) swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTimelineTouchEnd = (event: ReactTouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    const touch = event.changedTouches[0];
    swipeStartRef.current = null;
    if (!start || !touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;

    chooseDay(shiftDayKey(day, deltaX < 0 ? 1 : -1, today));
  };

  return (
    <section aria-label={t('dayView.label')} className="mb-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[16px] font-bold text-neutral-900">{t('dayView.label')}</h2>
        <label title={t('dayView.pickDate')} className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-dp-sm border border-neutral-200 bg-white text-neutral-600 shadow-dp-rest transition duration-200 ease-dp-out hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-within:ring-2 focus-within:ring-brand-600">
          <CalendarDays className="h-5 w-5" aria-hidden />
          <input
            type="date"
            value={day}
            min={today}
            max={last}
            onChange={(event) => chooseDay(event.target.value || today)}
            aria-label={t('dayView.pickDate')}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>

      <div className="relative -mx-4 mt-2">
        <div
          ref={dayStripRef}
          role="group"
          aria-label={t('dayView.dateSelector', { days: DAY_VIEW_DAYS })}
          className="flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
        {selectableDays.map((dateKey) => {
          const date = new Date(`${dateKey}T12:00:00Z`);
          const dayName = dateKey === today
            ? t('dayView.today')
            : dateKey === addDays(today, 1)
              ? t('dayView.tomorrow')
              : format.dateTime(date, { weekday: 'short', timeZone: 'UTC' });
          const dayNumber = format.dateTime(date, { day: 'numeric', timeZone: 'UTC' });
          const month = format.dateTime(date, { month: 'short', timeZone: 'UTC' });
          const selected = dateKey === day;
          const exceptions = rows.filter((row) => row.on_date === dateKey && row.source !== 'weekly'
            && (chamberId === null || row.chamber_id === chamberId));
          const exceptionKinds = Array.from(new Set(exceptions.map(scheduleChangeKind).filter((kind): kind is NonNullable<typeof kind> => kind !== null)));
          const exceptionLabels = exceptionKinds.map((kind) => {
            if (kind === 'added') return t('updateAdded');
            if (kind === 'moved') return t('updateMoved');
            if (kind === 'changed') return t('updateChanged');
            return t('updateCancelled');
          });
          const accessibleDate = format.dateTime(date, {
            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
          });
          const accessibleLabel = exceptionLabels.length > 0
            ? `${accessibleDate}. ${t('dayView.exceptions', { types: exceptionLabels.join(', ') })}`
            : accessibleDate;

          return (
            <button
              key={dateKey}
              type="button"
              data-day={dateKey}
              aria-label={accessibleLabel}
              aria-pressed={selected}
              aria-current={dateKey === today ? 'date' : undefined}
              onClick={() => chooseDay(dateKey)}
              className={`relative flex h-[68px] w-[68px] min-w-[68px] shrink-0 snap-center flex-col items-center justify-center rounded-xl border px-1 transition duration-200 ease-dp-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 motion-reduce:transition-none ${selected ? 'border-brand-700 bg-brand-700 text-white shadow-md ring-2 ring-brand-100 ring-offset-1' : 'border-neutral-200 bg-white text-neutral-700 shadow-sm hover:border-brand-300 hover:bg-brand-50'}`}
            >
              <span className="w-full whitespace-normal break-words text-center text-[11px] font-semibold leading-4">{dayName}</span>
              <span className="text-[18px] font-bold leading-6 tabular-nums">{dayNumber}</span>
              <span className={`text-[10px] uppercase tracking-wide leading-4 ${selected ? 'text-white/85' : 'text-neutral-500'}`}>{month}</span>
              {exceptionLabels.length > 0 && (
                <span aria-hidden="true" className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent-500 ring-2 ring-white" />
              )}
            </button>
          );
        })}
        </div>
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-0 top-0 w-7 bg-gradient-to-l from-white to-transparent" />
      </div>
      {hasSpecialChanges && (
        <p className="mt-1.5 flex items-center gap-2 text-[11px] leading-4 text-neutral-500">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-accent-500" />
          {t('dayView.specialDayMarker')}
        </p>
      )}

      <div className="mt-3 flex items-start gap-2 rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500" aria-hidden />
        <div className="min-w-0">
          <p className="text-[12px] leading-5 text-neutral-600">{t('dayView.timesCanChange')}</p>
          {confirmedAt && (
            <p className="mt-0.5 text-[11px] leading-4 text-neutral-500">
              {t('dayView.confirmedOn', {
                date: format.dateTime(new Date(confirmedAt), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }),
                time: format.dateTime(new Date(confirmedAt), { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }),
              })}
            </p>
          )}
        </div>
      </div>

      <div className="touch-pan-y" onTouchStart={handleTimelineTouchStart} onTouchEnd={handleTimelineTouchEnd}>
        {visits.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title={chamberId ? t('dayView.emptyForChamber') : t('dayView.empty')}
          />
        ) : (
          <ol aria-label={t('dayView.visitsTitle')} className="mt-3 space-y-3">
            {visits.map((visit) => {
              const chamber = chambers.find((item) => item.id === visit.chamber_id);
              const state = visitState(visit, now);
              const mapUrl = chamber ? chamberMapUrl(chamber) : null;
              const related = relatedScheduleChange(visit);
              const relatedTime = related ? `${clock(related.start_min)} – ${clock(related.end_min)}` : null;
              const visitKey = `${visit.on_date}:${visit.chamber_id}:${visit.source}:${visit.start_min}:${visit.end_min}`;
              const pastDetailsId = `past-visit-${visit.on_date}-${visit.chamber_id}-${visit.start_min}-${visit.end_min}`;
              const isPastSitting = state === 'past';
              const canShare = Boolean(chamber && visit.is_available && state !== 'past');
              const shareHref = canShare && chamber ? whatsappShareUrl(visitShareText([
                `*${doctorName} · ${visit.chamber_name}*`,
                `${dateLabel}, ${clock(visit.start_min)} – ${clock(visit.end_min)}`,
                chamber.address_line,
                mapUrl && `${t('directions')}: ${mapUrl}`,
                `${t('dayView.shareCheck')} ${chambersTabUrl(pageUrl)}`,
              ])) : null;
              const hasActions = Boolean(shareHref || (chamber && visit.is_available && (chamber.phone || chamber.whatsapp_number || mapUrl)));
              const kind = scheduleChangeKind(visit);
              const stateLabel = kind === 'moved' && !visit.is_available
                ? t('updateMoved')
                : t(`dayView.state.${state}`);
              const changeLabel = kind === 'added'
                ? t('updateAdded')
                : kind === 'changed'
                  ? t('updateChanged')
                  : kind === 'moved' && visit.is_available
                    ? t('updateMoved')
                    : null;
              const relatedLabel = relatedTime && related
                ? related.kind === 'moved-to'
                  ? t('updateMovedTo', { chamber: related.chamber ?? '', time: relatedTime })
                  : related.kind === 'moved-from'
                    ? t('updateMovedFrom', { chamber: related.chamber ?? '', time: relatedTime })
                    : t('updateChangedFrom', { time: relatedTime })
                : null;

              return (
                <li
                  key={visitKey}
                  className={`relative overflow-hidden rounded-2xl border shadow-sm transition-colors motion-reduce:transition-none ${kind === 'cancelled' ? 'border-rose-200 bg-rose-50/60' : state === 'now' && visit.is_available ? 'border-life-200 bg-life-50/60 shadow-dp-live' : isPastSitting || !visit.is_available ? 'border-neutral-200 bg-neutral-50' : 'border-brand-100 bg-white'}`}
                >
                  <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${kind === 'cancelled' ? 'bg-rose-400' : state === 'now' && visit.is_available ? 'bg-life-500' : isPastSitting || !visit.is_available ? 'bg-neutral-300' : 'bg-brand-500'}`} />
                  {isPastSitting ? (
                    <>
                      <button
                        type="button"
                        aria-expanded={expandedPastVisitKey === visitKey}
                        aria-controls={pastDetailsId}
                        onClick={() => setExpandedPastVisitKey(expandedPastVisitKey === visitKey ? null : visitKey)}
                        className="grid min-h-[64px] w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 pl-5 text-left transition hover:bg-neutral-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600"
                      >
                        <span className="grid min-w-0 grid-cols-[max-content_minmax(0,1fr)] items-center gap-2">
                          <span className="whitespace-nowrap text-[13px] font-semibold tabular-nums text-neutral-500">{clock(visit.start_min)} – {clock(visit.end_min)}</span>
                          <span className="truncate text-[13px] font-medium capitalize text-neutral-600">{visit.chamber_name}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-neutral-500">{stateLabel}</span>
                          <ChevronDown className={`h-4 w-4 text-neutral-500 transition-transform ${expandedPastVisitKey === visitKey ? 'rotate-180' : ''}`} aria-hidden />
                        </span>
                      </button>
                      <div id={pastDetailsId} hidden={expandedPastVisitKey !== visitKey} className="border-t border-neutral-200/80 px-4 pb-3 pl-5 pt-3">
                        {changeLabel && <p className="mb-2 text-[12px] font-medium text-neutral-600">{changeLabel}</p>}
                        {relatedLabel && <p className="mb-2 rounded-lg bg-neutral-100 px-3 py-2 text-[12px] leading-5 text-neutral-600">{relatedLabel}</p>}
                        {chamber && (
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="flex min-w-0 flex-1 items-start gap-1.5 text-[12px] leading-5 text-neutral-500 capitalize [overflow-wrap:anywhere]">
                              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
                              {displayAddress(chamber.address_line)}
                            </p>
                            {chamber.consultation_fee != null && (
                              <p className="shrink-0 text-[12px] font-medium text-neutral-500">{t('visitFee', { fee: format.currency(chamber.consultation_fee) })}</p>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className={`grid gap-3 p-3 pl-4 ${hasActions ? 'grid-cols-[minmax(0,1fr)_44px]' : 'grid-cols-1'}`}>
                      <div className="min-w-0">
                        <p className={`whitespace-nowrap text-[15px] font-bold leading-6 tabular-nums tracking-tight ${state === 'now' ? 'text-life-800' : kind === 'cancelled' || !visit.is_available ? 'text-neutral-500 line-through' : 'text-neutral-950'}`}>
                          {clock(visit.start_min)} – {clock(visit.end_min)}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className={`inline-flex min-h-6 items-center rounded-full px-2 py-1 text-[11px] font-semibold ${kind === 'moved' && !visit.is_available ? STATE_STYLE.past : kind === 'cancelled' ? STATE_STYLE.cancelled : STATE_STYLE[state]}`}>
                            {stateLabel}
                          </span>
                          {changeLabel && (
                            <span className={`inline-flex min-h-6 items-center rounded-full px-2 py-1 text-[11px] font-semibold ${kind === 'added' ? 'bg-amber-50 text-amber-800' : 'bg-brand-50 text-brand-700'}`}>
                              {changeLabel}
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-[14px] font-semibold capitalize leading-5 text-neutral-900 [overflow-wrap:anywhere]">{visit.chamber_name}</p>
                        {relatedLabel && (
                          <p className="mt-2 rounded-lg bg-neutral-100/80 px-3 py-2 text-[12px] leading-5 text-neutral-700">{relatedLabel}</p>
                        )}
                        {chamber && (
                          <div className="mt-3 border-t border-neutral-100 pt-3">
                            <p className="flex min-w-0 items-start gap-1.5 text-[12px] leading-5 text-neutral-600 capitalize [overflow-wrap:anywhere]">
                              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
                              {displayAddress(chamber.address_line)}
                            </p>
                            {chamber.consultation_fee != null && (
                              <p className="mt-1 text-[12px] font-semibold text-neutral-800">{t('visitFee', { fee: format.currency(chamber.consultation_fee) })}</p>
                            )}
                          </div>
                        )}
                      </div>
                      {hasActions && (
                        <div className="flex w-11 flex-col items-center gap-2">
                          {shareHref && (
                            <a href={shareHref} target="_blank" rel="noopener noreferrer" aria-label={t('dayView.share')} title={t('dayView.share')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-neutral-600 transition hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
                              <Share2 className="h-5 w-5" aria-hidden />
                            </a>
                          )}
                          {chamber?.phone && visit.is_available && (
                            <a href={`tel:${chamber.phone}`} onClick={() => onCall(chamber.id)} aria-label={t('callShort')} title={t('callShort')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
                              <Phone className="h-4 w-4" aria-hidden />
                            </a>
                          )}
                          {chamber?.whatsapp_number && visit.is_available && (
                            <a href={`https://wa.me/${chamber.whatsapp_number}`} target="_blank" rel="noopener noreferrer" onClick={() => onWhatsApp(chamber.id)} aria-label="WhatsApp" title="WhatsApp" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-life-600 text-white transition hover:bg-life-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-life-600">
                              <WhatsAppIcon className="h-4 w-4" />
                            </a>
                          )}
                          {mapUrl && visit.is_available && (
                            <a href={mapUrl} target="_blank" rel="noopener noreferrer" aria-label={t('directions')} title={t('directions')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 transition hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
                              <MapPin className="h-4 w-4" aria-hidden />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        {showNextVisit && nextVisit && (
          <section className="relative mt-4 overflow-hidden rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 via-white to-white p-4 shadow-sm" aria-live="polite">
            <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-brand-500" />
            <div className="pl-1">
            <button
              type="button"
              onClick={() => chooseDay(nextVisit.on_date)}
              className="block w-full min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
            >
              <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-brand-800">{t('dayView.nextLabel')}</span>
              <span className="mt-1 block text-[17px] font-bold tabular-nums text-neutral-950">
                {clock(nextVisit.start_min)} – {clock(nextVisit.end_min)}
              </span>
              <span className="mt-0.5 block text-[14px] font-semibold text-neutral-900 [overflow-wrap:anywhere]">
                {nextVisit.chamber_name}
              </span>
              <span className="mt-1 block text-[13px] leading-5 text-neutral-600">
                {format.dateTime(new Date(`${nextVisit.on_date}T12:00:00Z`), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}
                {scheduleChangeKind(nextVisit) === 'added' ? ` · ${t('updateAdded')}` : scheduleChangeKind(nextVisit) === 'moved' ? ` · ${t('updateMoved')}` : scheduleChangeKind(nextVisit) === 'changed' ? ` · ${t('updateChanged')}` : ''}
              </span>
              <span className="sr-only"> {t('dayView.nextAvailable')}</span>
            </button>
            {nextChamber?.address_line && (
              <p className="mt-2 flex items-start gap-1.5 text-[13px] leading-5 text-neutral-600 capitalize [overflow-wrap:anywhere]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {displayAddress(nextChamber.address_line)}
              </p>
            )}
            {nextChamber?.consultation_fee != null && (
              <p className="mt-1 text-[13px] font-semibold text-neutral-800">
                {t('visitFee', { fee: format.currency(nextChamber.consultation_fee) })}
              </p>
            )}
            {nextChamber && (
              <div className="mt-3 flex flex-wrap gap-2">
                {nextChamber.phone && (
                  <a href={`tel:${nextChamber.phone}`} onClick={() => onCall(nextChamber.id)} className="inline-flex h-11 min-w-[88px] flex-1 items-center justify-center gap-1 rounded-dp-sm bg-brand-600 px-2 text-[13px] font-semibold text-white transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                    <Phone className="h-4 w-4" aria-hidden /> {t('callShort')}
                  </a>
                )}
                {nextChamber.whatsapp_number && (
                  <a href={`https://wa.me/${nextChamber.whatsapp_number}`} target="_blank" rel="noopener noreferrer" onClick={() => onWhatsApp(nextChamber.id)} className="inline-flex h-11 min-w-[88px] flex-1 items-center justify-center gap-1 rounded-dp-sm bg-life-600 px-2 text-[13px] font-semibold text-white transition hover:bg-life-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-life-600 focus-visible:ring-offset-2">
                    <WhatsAppIcon className="h-4 w-4" /> WhatsApp
                  </a>
                )}
                {chamberMapUrl(nextChamber) && (
                  <a href={chamberMapUrl(nextChamber)!} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 min-w-[88px] flex-1 items-center justify-center gap-1 rounded-dp-sm border border-neutral-200 bg-white px-2 text-[13px] font-semibold text-neutral-700 transition hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                    <MapPin className="h-4 w-4" aria-hidden /> {t('directions')}
                  </a>
                )}
              </div>
            )}
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
