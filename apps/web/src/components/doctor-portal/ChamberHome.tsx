'use client';

import { useMemo, useState } from 'react';
import { Building2 } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { OverviewHeader } from '@/components/doctor-portal/overview-ui';
import { SlidingTabs } from '@/components/doctor-portal/SlidingTabs';
import { ChambersEditor } from '@/components/doctor-portal/ChambersEditor';
import { DoctorDayTimeline } from '@/components/doctor-portal/DoctorDayTimeline';
import { ScheduleConfirmCard } from '@/components/doctor-portal/ScheduleConfirmCard';
import { PlannerTab } from '@/components/doctor-portal/PlannerTab';
import type { ChamberEditData } from '@/lib/doctor-edit';
import type { ExceptionRow, SessionRow } from '@/lib/doctor-schedule';
import type { DayStatus } from '@/lib/day-status';

type Option = { id: string; label: string };
export type ChamberTab = 'schedule' | 'planner' | 'chamber';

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
    dayStatus: DayStatus;
  };
};

/** Stable per-chamber dot/tile colors, in the order chambers were saved. */
const CHAMBER_PALETTE = ['#0CAF74', '#F59E0B', '#1756C8', '#7C3AED', '#DB2777', '#0891B2', '#65A30D'];

/**
 * Doctor Mode → Chamber: one screen with a slim header and three sub-tabs.
 * Schedule is the default landing (one day at a time); Planner is date-first
 * planning (several dates, repeating sessions, planned changes); Chamber holds
 * the practice details themselves. The active tab is mirrored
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

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col px-4 pb-10 pt-1 sm:px-5">
      <OverviewHeader />

      {/* Practice header: one slim band, no intro copy (the tabs explain themselves) */}
      <section className="relative overflow-hidden rounded-dp-lg bg-gradient-to-br from-[#0A3D91] to-dp-primary px-4 py-3 text-white shadow-dp-raised animate-dp-rise">
        <div className="relative flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-dp-sm bg-white/15 ring-1 ring-white/20">
            <Building2 className="h-5 w-5" strokeWidth={1.8} aria-hidden />
          </span>
          <h1 className="min-w-0 text-[18px] font-bold leading-6 tracking-[-0.01em]">{t('chamberHome.title')}</h1>
        </div>
      </section>

      {/* Sub-tabs: Schedule (default) | Chamber. One indicator slides between them. */}
      <div className="mt-3 animate-dp-rise [animation-delay:60ms]">
        <SlidingTabs
          ariaLabel={t('chamberHome.title')}
          value={tab}
          onChange={switchTab}
          tabs={[
            { value: 'schedule', label: t('chamberHome.tabSchedule') },
            { value: 'planner', label: t('chamberHome.tabPlanner') },
            { value: 'chamber', label: t('chamberHome.tabChamber') },
          ]}
        />
      </div>

      {tab === 'schedule' && <ScheduleConfirmCard onChange={() => switchTab('planner')} />}

      <div key={tab} className="mt-3 min-w-0 animate-dp-fade">
        {tab === 'planner' ? (
          <PlannerTab
            todayKey={schedule.todayKey}
            startKey={schedule.startKey}
            dayCount={schedule.dayCount}
            sessions={schedule.sessions}
            exceptions={schedule.exceptions}
            chambers={schedule.chamberMap}
            chamberColors={chamberColors}
            onAddChamber={() => switchTab('chamber')}
          />
        ) : tab === 'schedule' ? (
          <DoctorDayTimeline
            todayKey={schedule.todayKey}
            startKey={schedule.startKey}
            dayCount={schedule.dayCount}
            sessions={schedule.sessions}
            exceptions={schedule.exceptions}
            chambers={schedule.chamberMap}
            chamberColors={chamberColors}
            dayStatus={schedule.dayStatus}
            onOpenPlanner={() => switchTab('planner')}
            onAddChamber={() => switchTab('chamber')}
          />
        ) : (
          <ChambersEditor chambers={chambers} areas={areas} />
        )}
      </div>
    </main>
  );
}
