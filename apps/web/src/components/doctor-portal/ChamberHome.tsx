'use client';

import { useMemo, useState } from 'react';
import { Building2 } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { OverviewHeader } from '@/components/doctor-portal/overview-ui';
import { SlidingTabs } from '@/components/doctor-portal/SlidingTabs';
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
const CHAMBER_PALETTE = ['#0CAF74', '#F59E0B', '#1756C8', '#7C3AED', '#DB2777', '#0891B2', '#65A30D'];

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

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col px-4 pb-10 pt-1 sm:px-5">
      <OverviewHeader />

      {/* Practice header: one compact green band */}
      <section className="relative overflow-hidden rounded-dp-xl bg-gradient-to-br from-life-700 via-life-700 to-life-600 px-5 py-4 text-white shadow-dp-float animate-dp-rise">
        <span aria-hidden className="absolute -right-10 -top-14 h-36 w-36 rounded-full bg-white/10" />
        <span aria-hidden className="absolute -bottom-14 right-14 h-24 w-24 rounded-full bg-white/[0.07]" />
        <div className="relative flex items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-dp-md bg-white/15 ring-1 ring-white/20">
            <Building2 className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold leading-4 text-white/80">{t('chamberHome.eyebrow')}</p>
            <h1 className="text-[22px] font-bold leading-7 tracking-[-0.02em]">{t('chamberHome.title')}</h1>
          </div>
        </div>
        <p className="relative mt-2.5 text-[13px] leading-5 text-white/90">
          {tab === 'schedule' ? t('schedule.intro') : t('chambers.intro')}
        </p>
      </section>

      {/* Sub-tabs: Schedule (default) | Chamber. One indicator slides between them. */}
      <div className="mt-4 animate-dp-rise [animation-delay:60ms]">
        <SlidingTabs
          ariaLabel={t('chamberHome.title')}
          value={tab}
          onChange={switchTab}
          tabs={[
            { value: 'schedule', label: t('chamberHome.tabSchedule') },
            { value: 'chamber', label: t('chamberHome.tabChamber') },
          ]}
        />
      </div>

      <div key={tab} className="mt-4 min-w-0 animate-dp-fade">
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
