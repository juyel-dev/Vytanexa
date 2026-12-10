'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clock3, MapPin, MessageSquareText, Phone } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { useResolvedLocale } from '@/lib/i18n-client';
import type { DoctorLead } from '@/lib/queries/doctor-portal';

type Filter = 'all' | 'new' | 'contacted' | 'completed';

type Props = {
  requests: DoctorLead[];
  chamberNames: Record<string, string>;
};

const STATUS_STYLE = {
  new: 'bg-blue-50 text-blue-700',
  contacted: 'bg-amber-50 text-amber-700',
  completed: 'bg-life-50 text-life-700',
  cancelled: 'bg-neutral-100 text-neutral-700',
  spam: 'bg-neutral-100 text-neutral-500',
} as const;

export function DoctorRequestsList({ requests, chamberNames }: Props) {
  const t = useT('doctorPortal');
  const locale = useResolvedLocale();
  const dateLocale = locale === 'bn' ? 'bn-IN' : locale === 'hi' ? 'hi-IN' : 'en-IN';
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);

  const counts = useMemo(() => ({
    all: requests.length,
    new: requests.filter((item) => item.status === 'new').length,
    contacted: requests.filter((item) => item.status === 'contacted').length,
    completed: requests.filter((item) => item.status === 'completed').length,
  }), [requests]);

  const visible = useMemo(
    () => filter === 'all' ? requests : requests.filter((item) => item.status === filter),
    [filter, requests]
  );

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: t('requests.filters.all') },
    { key: 'new', label: t('requests.filters.new') },
    { key: 'contacted', label: t('requests.filters.contacted') },
    { key: 'completed', label: t('requests.filters.completed') },
  ];

  const statusLabel = (status: DoctorLead['status']) => {
    switch (status) {
      case 'new': return t('requests.status.new');
      case 'contacted': return t('requests.status.contacted');
      case 'completed': return t('requests.status.completed');
      case 'cancelled': return t('requests.status.cancelled');
      case 'spam': return t('requests.status.spam');
    }
  };

  const preferredTimeLabel = (value: string | null) => {
    switch (value) {
      case 'morning': return t('requests.preferredTime.morning');
      case 'afternoon': return t('requests.preferredTime.afternoon');
      case 'evening': return t('requests.preferredTime.evening');
      case 'any': return t('requests.preferredTime.any');
      default: return null;
    }
  };

  const updateStatus = async (id: string, nextStatus: 'contacted' | 'completed') => {
    if (updatingId) return;
    setUpdatingId(id);
    setFailedId(null);

    try {
      const { data, error } = await createClient().rpc('doctor_update_lead_status', {
        p_lead_id: id,
        p_next_status: nextStatus,
      });
      if (error || data !== true) throw new Error('update_failed');
      router.refresh();
    } catch {
      setFailedId(id);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-[640px] flex-col gap-4 px-4 py-4">
      <div>
        <p className="text-[13px] leading-5 text-neutral-600">{t('requests.intro')}</p>
        <p className="mt-1 text-[12px] leading-5 text-neutral-500">{t('requests.privacyNote')}</p>
      </div>

      <div className="grid grid-cols-4 gap-2" aria-label={t('requests.filters.ariaLabel')}>
        {filters.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={
              'flex min-h-[58px] flex-col items-center justify-center rounded-xl border px-1 py-2 text-center transition-colors ' +
              (filter === key
                ? 'border-brand-600 bg-brand-50 text-brand-700'
                : 'border-neutral-200 bg-white text-neutral-600')
            }
          >
            <span className="text-[18px] font-bold tabular-nums">{counts[key]}</span>
            <span className="text-[10px] font-semibold leading-4">{label}</span>
          </button>
        ))}
      </div>

      {requests.length === 100 && (
        <p className="text-[12px] text-neutral-500">{t('requests.latestLimit')}</p>
      )}

      {requests.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-neutral-300 bg-white px-5 py-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
            <MessageSquareText className="h-5 w-5" aria-hidden />
          </div>
          <h2 className="mt-3 text-[15px] font-semibold text-neutral-900">{t('requests.emptyTitle')}</h2>
          <p className="mt-1 text-[13px] leading-5 text-neutral-500">{t('requests.emptyBody')}</p>
        </section>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-neutral-200 bg-white p-5 text-center text-[13px] text-neutral-500">
          {t('requests.noFilteredRequests')}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {visible.map((item) => {
            const nextStatus = item.status === 'new' ? 'contacted' : item.status === 'contacted' ? 'completed' : null;
            const busy = updatingId === item.id;
            const preferredTime = preferredTimeLabel(item.preferred_time);

            return (
              <article key={item.id} className="rounded-2xl border border-neutral-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="break-words text-[15px] font-semibold text-neutral-900">{item.patient_name}</h2>
                    <a
                      href={'tel:' + item.patient_phone}
                      className="mt-1 inline-flex min-h-8 items-center gap-1.5 text-[14px] font-semibold text-brand-700 underline-offset-2 hover:underline"
                    >
                      <Phone className="h-4 w-4" aria-hidden />
                      {item.patient_phone}
                    </a>
                  </div>
                  <span className={'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ' + STATUS_STYLE[item.status]}>
                    {statusLabel(item.status)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[12px] text-neutral-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="h-3.5 w-3.5" aria-hidden />
                    {new Intl.DateTimeFormat(dateLocale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(item.created_at))}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" aria-hidden />
                    {item.chamber_id ? chamberNames[item.chamber_id] ?? t('requests.chamberUnavailable') : t('requests.anyChamber')}
                  </span>
                  {preferredTime && <span>{t('requests.preferredLabel')}: {preferredTime}</span>}
                </div>

                {item.message && (
                  <div className="mt-3 rounded-xl bg-neutral-50 p-3">
                    <p className="text-[11px] font-semibold text-neutral-500">{t('requests.messageLabel')}</p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-5 text-neutral-700">{item.message}</p>
                  </div>
                )}

                {failedId === item.id && (
                  <p role="alert" className="mt-3 text-[12px] text-emergency-700">{t('requests.updateFailed')}</p>
                )}

                {nextStatus && (
                  <button
                    type="button"
                    onClick={() => void updateStatus(item.id, nextStatus)}
                    disabled={Boolean(updatingId)}
                    className="mt-3 flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-600 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-brand-700 disabled:cursor-wait disabled:opacity-50"
                  >
                    {busy
                      ? t('requests.updating')
                      : item.status === 'new'
                        ? t('requests.markContacted')
                        : t('requests.markCompleted')}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
