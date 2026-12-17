'use client';

import { useT } from '@vytanexa/i18n/client';
import { CARD } from '@/components/doctor-portal/overview-ui';
import { replyParts, summaryIsEmpty, summaryTiles, type WeeklySummary as Summary } from '@/lib/lead-outcome';

/** Last seven days, only with numbers the app really records. Unknown tiles are hidden, never shown as zero. */
export function WeeklySummary({ summary }: { summary: Summary }) {
  const t = useT('doctorPortal');

  if (summaryIsEmpty(summary)) {
    return (
      <section className={CARD + ' p-4'} aria-label={t('dash.week.title')}>
        <h2 className="text-[15px] font-semibold leading-5 text-neutral-950">{t('dash.week.title')}</h2>
        <p className="mt-1 text-[13px] leading-5 text-neutral-600">{t('dash.week.emptyBody')}</p>
      </section>
    );
  }

  const tiles = summaryTiles(summary);
  const reply = summary.medianReplyMinutes === null ? null : replyParts(summary.medianReplyMinutes);
  const value = (tile: (typeof tiles)[number]): string => {
    switch (tile) {
      case 'newRequests': return String(summary.newRequests);
      case 'answered': return String(summary.answered);
      case 'came': return String(summary.came);
      case 'reply': return reply ? t(reply.unit === 'min' ? 'dash.week.replyMin' : reply.unit === 'h' ? 'dash.week.replyH' : 'dash.week.replyD', { value: reply.value }) : '';
    }
  };
  const label = (tile: (typeof tiles)[number]): string =>
    ({ newRequests: t('dash.week.newRequests'), answered: t('dash.week.answered'), reply: t('dash.week.reply'), came: t('dash.week.came') })[tile];

  return (
    <section className={CARD + ' p-4'} aria-label={t('dash.week.title')}>
      <h2 className="text-[15px] font-semibold leading-5 text-neutral-950">{t('dash.week.title')}</h2>
      <p className="text-[12px] leading-[17px] text-neutral-600">{t('dash.week.sub')}</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4">
        {tiles.map((tile) => (
          <div key={tile} className="min-w-0">
            <dd className="text-[26px] font-semibold leading-8 tabular-nums text-neutral-950">{value(tile)}</dd>
            <dt className="mt-0.5 text-[12px] font-semibold leading-4 text-neutral-600">{label(tile)}</dt>
          </div>
        ))}
      </dl>
      {reply && <p className="mt-3 text-[12px] leading-[17px] text-neutral-600">{t('dash.week.replyNote')}</p>}
    </section>
  );
}
