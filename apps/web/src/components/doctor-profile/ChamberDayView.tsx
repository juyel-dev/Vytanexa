'use client';

import { useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, MoreVertical, Phone, Share2 } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { useFormatter } from '@/lib/i18n-client';
import { ChamberPhotoStrip } from './ChamberPhotoStrip';
import { toChamberPhotos } from '@/lib/chamber-photos';
import { chamberMapUrl } from '@/lib/chamber-map';
import { addDays, formatMinutes, istNow } from '@/lib/ist-time';
import { formatClock } from '@/lib/doctor-chamber-schedule';
import { chambersTabUrl, visitShareText, whatsappShareUrl } from '@/lib/visit-share';
import { clampDayKey, DAY_VIEW_DAYS, lastDayKey, visitsOn, visitState, type VisitState } from '@/lib/day-view';
import type { DoctorDetail } from '@/lib/queries/doctor-detail';
import type { PublicEffectiveScheduleRow } from '@/lib/queries/doctor-schedule-public';

const STATE_STYLE: Record<VisitState, string> = {
  now: 'bg-life-50 text-life-700',
  upcoming: 'bg-accent-50 text-accent-600',
  past: 'bg-neutral-100 text-neutral-500',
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
}: {
  chambers: DoctorDetail['chambers'];
  rows: PublicEffectiveScheduleRow[];
  /** null = every chamber. */
  chamberId: string | null;
  onCall: (chamberId: string) => void;
  confirmedAt?: string | null;
  doctorName: string;
  pageUrl: string;
}) {
  const t = useT('doctor.chambers');
  const tShared = useT('shared');
  const format = useFormatter();
  const [now, setNow] = useState(() => istNow());
  const [picked, setPicked] = useState<string | null>(null);
  const [menuKey, setMenuKey] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(istNow()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const today = now.dateKey;
  const last = lastDayKey(today);
  const day = clampDayKey(picked ?? today, today);
  const visits = visitsOn(rows, day, chamberId);
  const dateLabel = format.dateTime(new Date(`${day}T12:00:00Z`), {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  });
  const arrow = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 disabled:opacity-30';

  return (
    <section aria-label={t('dayView.label')} className="mb-4">
      <div className="flex items-center gap-2">
        <button type="button" className={arrow} disabled={day <= today} onClick={() => setPicked(addDays(day, -1))} aria-label={t('dayView.prev')}>
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1 text-center" aria-live="polite">
          <p className="text-[18px] font-bold text-neutral-900">
            {day === today ? t('dayView.today') : day === addDays(today, 1) ? t('dayView.tomorrow') : dateLabel}
          </p>
          {(day === today || day === addDays(today, 1)) && <p className="text-[12px] text-neutral-500">{dateLabel}</p>}
        </div>
        <button type="button" className={arrow} disabled={day >= last} onClick={() => setPicked(addDays(day, 1))} aria-label={t('dayView.next')}>
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>

      <label className="mt-2 flex items-center justify-center gap-2 text-[12px] font-semibold text-neutral-600">
        <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
        {t('dayView.pickDate')}
        <input
          type="date"
          value={day}
          min={today}
          max={last}
          onChange={(e) => setPicked(e.target.value || null)}
          className="h-11 rounded-md border border-neutral-200 bg-white px-2 text-[13px] text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
        />
      </label>

      {visits.length === 0 && (
        <p className="mt-3 rounded-xl border border-dashed border-neutral-300 bg-white px-4 py-6 text-center text-[13px] text-neutral-500">
          {t('dayView.empty')}
        </p>
      )}

      <ol className="mt-3 space-y-2">
        {visits.map((v) => {
          const chamber = chambers.find((c) => c.id === v.chamber_id);
          const state = visitState(v, now);
          const mapUrl = chamber ? chamberMapUrl(chamber) : null;
          const relatedTime = v.related_start_min != null && v.related_end_min != null
            ? `${clock(v.related_start_min)} – ${clock(v.related_end_min)}`
            : null;
          const visitKey = `${v.chamber_id}:${v.source}:${v.start_min}:${v.end_min}`;
          const canShare = Boolean(chamber && v.is_available && state !== 'past');
          const menuOpen = canShare && menuKey === visitKey;
          const shareHref = canShare && chamber ? whatsappShareUrl(visitShareText([
            `*${doctorName} · ${v.chamber_name}*`,
            `${dateLabel}, ${clock(v.start_min)} – ${clock(v.end_min)}`,
            chamber.address_line,
            mapUrl && `${t('directions')}: ${mapUrl}`,
            `${t('dayView.shareCheck')} ${chambersTabUrl(pageUrl)}`,
          ])) : null;
          return (
            <li
              key={visitKey}
              className={`rounded-xl border bg-white p-3 shadow-sm ${state === 'now' ? 'border-2 border-life-600' : 'border-neutral-200'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className={`text-[15px] font-bold ${v.is_available ? 'text-neutral-900' : 'text-neutral-400 line-through'}`}>
                  {clock(v.start_min)} – {clock(v.end_min)}
                </p>
                <div className="flex shrink-0 items-center gap-1">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATE_STYLE[state]}`}>
                    {state === 'cancelled' && v.source === 'moved' ? t('updateMoved') : t(`dayView.state.${state}`)}
                  </span>
                  {shareHref && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setMenuKey(menuOpen ? null : visitKey)}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        aria-label={tShared('moreOptions.title')}
                        className="flex h-11 w-11 items-center justify-center rounded-full text-neutral-500 transition hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                      >
                        <MoreVertical className="h-5 w-5" aria-hidden />
                      </button>
                      {menuOpen && (
                        <>
                          <button type="button" aria-hidden="true" tabIndex={-1} onClick={() => setMenuKey(null)} className="fixed inset-0 z-20 cursor-default bg-transparent" />
                          <div role="menu" aria-label={tShared('moreOptions.title')} className="absolute right-0 top-11 z-30 w-56 overflow-hidden rounded-xl border border-neutral-200 bg-white py-1.5 shadow-lg">
                            <a href={shareHref} target="_blank" rel="noopener noreferrer" role="menuitem" onClick={() => setMenuKey(null)} className="flex min-h-11 items-center gap-2 px-4 text-[13px] font-semibold text-neutral-700 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600">
                              <Share2 className="h-4 w-4 shrink-0" aria-hidden /> {t('dayView.share')}
                            </a>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <p className="mt-1 text-[14px] font-semibold text-neutral-800 [overflow-wrap:anywhere]">{v.chamber_name}</p>
              {v.source === 'added' && <p className="text-[12px] text-amber-900">{t('updateAdded')}</p>}
              {v.related_chamber_name && relatedTime && (
                <p className="text-[12px] text-amber-900">
                  {v.source === 'moved'
                    ? t('updateMovedTo', { chamber: v.related_chamber_name, time: relatedTime })
                    : t('updateChangedFrom', { chamber: v.related_chamber_name, time: relatedTime })}
                </p>
              )}
              {chamber && (
                <>
                  <p className="mt-1 text-[13px] text-neutral-600 [overflow-wrap:anywhere]">{chamber.address_line}</p>
                  {v.is_available && state !== 'past' && (
                    <>
                      <ChamberPhotoStrip photos={toChamberPhotos(chamber.chamber_photos)} chamberName={chamber.chamber_name} />
                      <div className="mt-3 flex gap-2">
                        <a href={`tel:${chamber.phone}`} onMouseDown={() => onCall(chamber.id)} className="flex h-11 flex-1 items-center justify-center gap-1 rounded-md bg-brand-600 text-[13px] font-semibold text-white">
                          <Phone className="h-4 w-4" aria-hidden /> {t('callShort')}
                        </a>
                        {mapUrl && (
                          <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="flex h-11 flex-1 items-center justify-center gap-1 rounded-md border border-neutral-200 text-[13px] font-semibold text-neutral-700">
                            <MapPin className="h-4 w-4" aria-hidden /> {t('directions')}
                          </a>
                        )}
                      </div>
                    </>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-[11px] leading-4 text-neutral-500">{t('dayView.note', { days: DAY_VIEW_DAYS - 1 })}</p>
      {confirmedAt && (
        <p className="mt-1 text-[11px] font-semibold leading-4 text-neutral-600">
          {t('dayView.confirmedOn', { date: format.dateTime(new Date(confirmedAt), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) })}
        </p>
      )}
    </section>
  );
}
