'use client';

import { useEffect, useRef, useState, type TouchEvent as ReactTouchEvent } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, MoreVertical, Phone, Share2 } from 'lucide-react';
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
  now: 'bg-life-50 text-life-700',
  upcoming: 'bg-neutral-100 text-neutral-700',
  past: 'bg-neutral-100 text-neutral-600',
  cancelled: 'bg-rose-100 text-rose-700',
};

const clock = (min: number) => formatClock(formatMinutes(min));

export function ChamberDayView({
  chambers,
  rows,
  chamberId,
  onCall,
  confirmedAt,
  doctorName,
  pageUrl,
  onSelectedDayChange,
}: {
  chambers: DoctorDetail['chambers'];
  rows: PublicEffectiveScheduleRow[];
  /** null = every chamber. */
  chamberId: string | null;
  onCall: (chamberId: string) => void;
  confirmedAt?: string | null;
  doctorName: string;
  pageUrl: string;
  onSelectedDayChange?: (day: string) => void;
}) {
  const t = useT('doctor.chambers');
  const tShared = useT('shared');
  const format = useFormatter();
  const [now, setNow] = useState(() => istNow());
  const [picked, setPicked] = useState<string | null>(null);
  const [menuKey, setMenuKey] = useState<string | null>(null);
  const dayStripRef = useRef<HTMLDivElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuItemRef = useRef<HTMLAnchorElement>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(istNow()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const today = now.dateKey;
  const last = lastDayKey(today);
  const day = clampDayKey(picked ?? today, today);
  const selectableDays = dayKeysInView(today);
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
    setMenuKey(null);
    const selected = dayStripRef.current?.querySelector<HTMLButtonElement>(`[data-day="${day}"]`);
    selected?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'auto' });
    onSelectedDayChange?.(day);
  }, [day, chamberId, onSelectedDayChange]);

  useEffect(() => {
    if (menuKey) menuItemRef.current?.focus();
  }, [menuKey]);

  const chooseDay = (nextDay: string) => {
    setPicked(nextDay);
    setMenuKey(null);
    onSelectedDayChange?.(nextDay);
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

  const arrow = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 transition hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:opacity-30';

  return (
    <section aria-label={t('dayView.label')} className="mb-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[16px] font-bold text-neutral-900">{t('dayView.label')}</h2>
        <label className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-dp-sm border border-neutral-200 bg-white text-neutral-600 shadow-dp-rest transition duration-200 ease-dp-out hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-within:ring-2 focus-within:ring-brand-600">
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

      <div className="flex items-center gap-2">
        <button type="button" className={arrow} disabled={day <= today} onClick={() => chooseDay(addDays(day, -1))} aria-label={t('dayView.prev')}>
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1 text-center" aria-live="polite">
          <p className="text-[17px] font-bold text-neutral-900">
            {day === today ? t('dayView.today') : day === addDays(today, 1) ? t('dayView.tomorrow') : dateLabel}
          </p>
        </div>
        <button type="button" className={arrow} disabled={day >= last} onClick={() => chooseDay(addDays(day, 1))} aria-label={t('dayView.next')}>
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>

      <div
        ref={dayStripRef}
        role="group"
        aria-label={t('dayView.dateSelector', { days: DAY_VIEW_DAYS })}
        className="-mx-4 mt-3 flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
              className={`relative flex h-[72px] w-[72px] min-w-[72px] shrink-0 snap-center flex-col items-center justify-center rounded-dp-md border px-1 transition duration-200 ease-dp-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 motion-reduce:transition-none ${selected ? 'border-brand-600 bg-brand-600 text-white shadow-dp-raised' : 'border-neutral-200 bg-white text-neutral-700 shadow-dp-rest hover:border-brand-300 hover:bg-brand-50'}`}
            >
              <span className="w-full whitespace-normal break-words text-center text-[11px] font-semibold leading-4">{dayName}</span>
              <span className="text-[18px] font-bold leading-6 tabular-nums">{dayNumber}</span>
              <span className={`text-[11px] leading-4 ${selected ? 'text-white/85' : 'text-neutral-500'}`}>{month}</span>
              {exceptionLabels.length > 0 && (
                <span aria-hidden="true" className={`absolute right-1.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none ${selected ? 'bg-white text-brand-700' : 'bg-accent-100 text-accent-800'}`}>
                  {exceptionKinds.length > 1 ? '!' : exceptionKinds[0] === 'moved' ? '↗' : exceptionKinds[0] === 'cancelled' ? '×' : exceptionKinds[0] === 'added' ? '+' : '~'}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-[13px] font-medium leading-5 text-neutral-700">{t('dayView.timesCanChange')}</p>
      {confirmedAt && (
        <p className="mt-1 text-[13px] leading-5 text-neutral-700">
          {t('dayView.confirmedOn', { date: format.dateTime(new Date(confirmedAt), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) })}
        </p>
      )}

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
              const canShare = Boolean(chamber && visit.is_available && state !== 'past');
              const menuOpen = canShare && menuKey === visitKey;
              const shareHref = canShare && chamber ? whatsappShareUrl(visitShareText([
                `*${doctorName} · ${visit.chamber_name}*`,
                `${dateLabel}, ${clock(visit.start_min)} – ${clock(visit.end_min)}`,
                chamber.address_line,
                mapUrl && `${t('directions')}: ${mapUrl}`,
                `${t('dayView.shareCheck')} ${chambersTabUrl(pageUrl)}`,
              ])) : null;
              const kind = scheduleChangeKind(visit);
              const stateLabel = kind === 'moved'
                ? t('updateMoved')
                : kind === 'changed'
                  ? t('updateChanged')
                  : kind === 'added'
                    ? t('updateAdded')
                    : kind === 'cancelled'
                      ? t('updateCancelled')
                      : t(`dayView.state.${state}`);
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
                  className={`rounded-dp-lg border p-4 shadow-dp-rest transition duration-200 ease-dp-out hover:shadow-dp-raised motion-reduce:transition-none ${kind === 'cancelled' ? 'border-rose-200 bg-rose-50/60' : state === 'now' && visit.is_available ? 'border-life-600 bg-life-50/60 shadow-dp-live' : state === 'past' || !visit.is_available ? 'border-neutral-200 bg-neutral-100/80' : 'border-neutral-200 bg-white'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-[16px] font-bold tabular-nums ${visit.is_available ? 'text-neutral-900' : 'text-neutral-500 line-through'}`}>
                      {clock(visit.start_min)} – {clock(visit.end_min)}
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 py-1 text-[12px] font-semibold ${kind === 'moved' && !visit.is_available ? STATE_STYLE.past : kind === 'cancelled' ? STATE_STYLE.cancelled : STATE_STYLE[state]}`}>
                        {stateLabel}
                      </span>
                      {shareHref && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setMenuKey(menuOpen ? null : visitKey)}
                            ref={menuOpen ? menuTriggerRef : null}
                            aria-haspopup="menu"
                            aria-expanded={menuOpen}
                            aria-label={tShared('moreOptions.title')}
                            className="flex h-11 w-11 items-center justify-center rounded-full text-neutral-500 transition duration-150 hover:bg-neutral-100 active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                          >
                            <MoreVertical className="h-5 w-5" aria-hidden />
                          </button>
                          {menuOpen && (
                            <>
                              <button type="button" aria-hidden="true" tabIndex={-1} onClick={() => { menuTriggerRef.current?.focus(); setMenuKey(null); }} className="fixed inset-0 z-20 cursor-default bg-transparent" />
                              <div
                                role="menu"
                                aria-label={tShared('moreOptions.title')}
                                onKeyDown={(event) => {
                                  if (event.key === 'Escape') {
                                    event.preventDefault();
                                    setMenuKey(null);
                                    menuTriggerRef.current?.focus();
                                  }
                                }}
                                className="absolute right-0 top-11 z-30 w-56 overflow-hidden rounded-xl border border-neutral-200 bg-white py-1.5 shadow-lg"
                              >
                                <a ref={menuItemRef} href={shareHref} target="_blank" rel="noopener noreferrer" role="menuitem" onClick={() => setMenuKey(null)} className="flex min-h-11 items-center gap-2 px-4 text-[13px] font-semibold text-neutral-700 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600">
                                  <Share2 className="h-4 w-4 shrink-0" aria-hidden /> {t('dayView.share')}
                                </a>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-[14px] font-semibold text-neutral-900 [overflow-wrap:anywhere]">{visit.chamber_name}</p>
                  {kind === 'added' && <p className="mt-1 text-[13px] font-medium text-amber-900">{t('updateAdded')}</p>}
                  {relatedLabel && <p className="mt-1 text-[13px] leading-5 text-neutral-700">{relatedLabel}</p>}
                  {chamber && (
                    <>
                      <p className="mt-1 text-[13px] leading-5 text-neutral-700 [overflow-wrap:anywhere]">{chamber.address_line}</p>
                      {visit.is_available && state !== 'past' && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <a href={`tel:${chamber.phone}`} onClick={() => onCall(chamber.id)} className="flex h-11 min-w-[112px] flex-1 items-center justify-center gap-1 rounded-dp-sm bg-brand-600 text-[13px] font-semibold text-white shadow-sm transition duration-150 hover:bg-brand-700 hover:shadow-md active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                            <Phone className="h-4 w-4" aria-hidden /> {t('callShort')}
                          </a>
                          {mapUrl && (
                            <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="flex h-11 min-w-[112px] flex-1 items-center justify-center gap-1 rounded-dp-sm border border-neutral-200 bg-white text-[13px] font-semibold text-neutral-700 transition duration-150 hover:border-brand-300 hover:bg-brand-50 active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                              <MapPin className="h-4 w-4" aria-hidden /> {t('directions')}
                            </a>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        {showNextVisit && nextVisit && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-dp-sm border border-brand-100 bg-brand-50/70 p-3" aria-live="polite">
            <button type="button" onClick={() => chooseDay(nextVisit.on_date)} className="min-w-0 flex-1 text-left text-[13px] leading-5 text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
              <span className="font-bold text-brand-800">{t('dayView.nextLabel')}: </span>
              <span>
                {format.dateTime(new Date(`${nextVisit.on_date}T12:00:00Z`), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}
                {' · '}{clock(nextVisit.start_min)} – {clock(nextVisit.end_min)}
                {' · '}{nextVisit.chamber_name}
                {scheduleChangeKind(nextVisit) === 'added' ? ` · ${t('updateAdded')}` : scheduleChangeKind(nextVisit) === 'moved' ? ` · ${t('updateMoved')}` : scheduleChangeKind(nextVisit) === 'changed' ? ` · ${t('updateChanged')}` : ''}
              </span>
              <span className="sr-only"> {t('dayView.nextAvailable')}</span>
            </button>
            {nextChamber && (
              <a
                href={`tel:${nextChamber.phone}`}
                onClick={() => onCall(nextChamber.id)}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1 rounded-dp-sm bg-brand-600 px-4 text-[13px] font-semibold text-white transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
              >
                <Phone className="h-4 w-4" aria-hidden /> {t('callShort')}
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
