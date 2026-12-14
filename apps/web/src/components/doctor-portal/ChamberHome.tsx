'use client';

import { useMemo, useState } from 'react';
import { Building2 } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { OverviewHeader } from '@/components/doctor-portal/overview-ui';
import { ChambersEditor } from '@/components/doctor-portal/ChambersEditor';
import { DoctorDayTimeline } from '@/components/doctor-portal/DoctorDayTimeline';
import type { ChamberEditData } from '@/lib/doctor-edit';
import type { ExceptionRow, SessionRow } from '@/lib/doctor-schedule';

type Option = { id: string; label: string };
export type ChamberTab = 'schedule' | 'chamber';

type Props = {
  initialTab: ChamberTab;
  chambers: ChamberEditData[];
  areas: Option[];
  schedule: {
    todayKey: string;
    startKey: string;
    dayCount: number;
    sessions: SessionRow[];
    exceptions: ExceptionRow[];
    chamberMap: Record<string, { name: string; address: string; active: boolean }>;
  };
};

/** Stable per-chamber dot/tile colors, in the order chambers were saved. */
const CHAMBER_PALETTE = ['#0A6E46', '#D97706', '#2563EB', '#7C3AED', '#DB2777', '#0891B2', '#65A30D'];

/**
 * Doctor Mode → Chamber: one screen with a green header and two sub-tabs.
 * Schedule is the default landing (what patients see, plus edit options);
 * Chamber holds the practice details themselves. The active tab is mirrored
 * into ?tab= so profile/settings links can deep-link to the details list.
 */
export function ChamberHome({ initialTab, chambers, areas, schedule }: Props) {
  const t = useT('doctorPortal');
  const [tab, setTab] = useState<ChamberTab>(initialTab);

  const chamberColors = useMemo(() => {
    const map: Record<string, string> = {};
    chambers.forEach((c, i) => {
      map[c.id] = CHAMBER_PALETTE[i % CHAMBER_PALETTE.length]!;
    });
    return map;
  }, [chambers]);

  const switchTab = (next: ChamberTab) => {
    setTab(next);
    window.history.replaceState(null, '', `/doctor/chambers?tab=${next}`);
  };

  const tabButton = (value: ChamberTab, label: string) => {
    const active = tab === value;
    return (
      <button
        type="button"
        role="tab"
        aria-selected={active}
        onClick={() => switchTab(value)}
        className={
          'min-h-11 rounded-full text-[14px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6E46] focus-visible:ring-offset-1 ' +
          (active ? 'bg-[#0A6E46] text-white shadow-sm' : 'text-[#5B6B62] hover:text-[#064E31]')
        }
      >
        {label}
      </button>
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col px-4 pb-10 pt-1 sm:px-5">
      <OverviewHeader />

      {/* Green section */}
      <section className="relative overflow-hidden rounded-[24px] bg-[#0A6E46] p-5 text-white">
        <span aria-hidden className="absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/10" />
        <span aria-hidden className="absolute -bottom-16 right-16 h-28 w-28 rounded-full bg-white/[0.07]" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/85">{t('chamberHome.eyebrow')}</p>
            <h1 className="mt-1.5 text-[26px] font-bold leading-tight tracking-[-0.02em]">{t('chamberHome.title')}</h1>
            <p className="mt-1 max-w-[300px] text-[13px] leading-5 text-white/90">
              {tab === 'schedule' ? t('schedule.intro') : t('chambers.intro')}
            </p>
          </div>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
            <Building2 className="h-6 w-6" strokeWidth={1.8} aria-hidden />
          </span>
        </div>
      </section>

      {/* Sub-tabs: Schedule (default) | Chamber */}
      <div className="mt-4 grid grid-cols-2 gap-1 rounded-full bg-[#E7EFEA] p-1" role="tablist" aria-label={t('chamberHome.title')}>
        {tabButton('schedule', t('chamberHome.tabSchedule'))}
        {tabButton('chamber', t('chamberHome.tabChamber'))}
      </div>

      <div className="mt-4 min-w-0">
        {tab === 'schedule' ? (
          <DoctorDayTimeline
            todayKey={schedule.todayKey}
            startKey={schedule.startKey}
            dayCount={schedule.dayCount}
            sessions={schedule.sessions}
            exceptions={schedule.exceptions}
            chambers={schedule.chamberMap}
            chamberColors={chamberColors}
          />
        ) : (
          <ChambersEditor chambers={chambers} areas={areas} onShowSchedule={() => switchTab('schedule')} />
        )}
      </div>
    </main>
  );
}
