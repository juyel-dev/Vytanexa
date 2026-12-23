'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, MessageCircle, MessageSquareText, Phone } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { useResolvedLocale } from '@/lib/i18n-client';
import type { DoctorLead } from '@/lib/queries/doctor-portal';
import { displayPhone, doctorDisplayName, rememberCall, telHref, whatsappHref } from '@/lib/doctor-requests';
import { updateLeadStatus } from '@/lib/doctor-requests-client';
import { CallFollowUp } from '@/components/doctor-portal/CallFollowUp';
import { OverviewHeader } from '@/components/doctor-portal/overview-ui';

type Filter = 'all' | 'new' | 'contacted' | 'completed';

type Props = {
  requests: DoctorLead[];
  chamberNames: Record<string, string>;
  /** Doctor's name in the page language, used in the ready-to-send WhatsApp message. */
  doctorName?: string;
};

export const REQUEST_STATUS_STYLE = {
  new: 'bg-blue-50 text-blue-800',
  contacted: 'bg-amber-100 text-amber-900',
  completed: 'bg-emerald-50 text-emerald-800',
  cancelled: 'bg-neutral-100 text-neutral-700',
  spam: 'bg-neutral-100 text-neutral-600',
} as const;

const BTN_PRIMARY = 'flex min-h-11 items-center justify-center gap-2 rounded-xl bg-dp-action px-3 text-[14px] font-semibold text-white transition-colors hover:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2';
const BTN_OUTLINE = 'flex min-h-11 items-center justify-center gap-2 rounded-xl border border-dp-action bg-white px-3 text-[14px] font-semibold text-dp-action-dark transition-colors hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary';

export function DoctorRequestsList({ requests, chamberNames, doctorName }: Props) {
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

  const markHandled = async (id: string) => {
    if (updatingId) return;
    setUpdatingId(id);
    setFailedId(null);
    const ok = await updateLeadStatus(id, 'completed');
    setUpdatingId(null);
    if (!ok) {
      setFailedId(id);
      return;
    }
    router.refresh();
  };

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 pb-8 pt-1 sm:px-5">
      <OverviewHeader />

      <section className="space-y-1">
        <h1 className="text-[28px] font-semibold leading-8 tracking-[-0.035em] text-neutral-950">{t('requests.title')}</h1>
        <p className="text-[14px] leading-5 text-neutral-600">{t('requests.intro')}</p>
      </section>

      <div className="grid grid-cols-4 gap-2" role="group" aria-label={t('requests.filters.ariaLabel')}>
        {filters.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={
              'flex min-h-[58px] flex-col items-center justify-center rounded-xl border px-1 py-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary ' +
              (filter === key ? 'border-dp-primary bg-dp-wash text-dp-action-dark' : 'border-neutral-200 bg-white text-neutral-700')
            }
          >
            <span className="text-[18px] font-bold tabular-nums">{counts[key]}</span>
            <span className="text-[11px] font-semibold leading-4">{label}</span>
          </button>
        ))}
      </div>

      <CallFollowUp requests={requests.map((item) => ({ id: item.id, name: item.patient_name, status: item.status }))} />

      {requests.length === 100 && <p className="text-[12px] text-neutral-600">{t('requests.latestLimit')}</p>}

      {requests.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-neutral-300 bg-white px-5 py-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
            <MessageSquareText className="h-5 w-5" aria-hidden />
          </div>
          <h2 className="mt-3 text-[15px] font-semibold text-neutral-900">{t('requests.emptyTitle')}</h2>
          <p className="mt-1 text-[13px] leading-5 text-neutral-600">{t('requests.emptyBody')}</p>
        </section>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-neutral-200 bg-white p-5 text-center text-[13px] text-neutral-600">{t('requests.noFilteredRequests')}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {visible.map((item) => {
            const preferredTime = preferredTimeLabel(item.preferred_time);
            const wa = whatsappHref(item.patient_phone, doctorName ? t('requests.whatsappPrefill', { patient: item.patient_name, doctor: doctorDisplayName(doctorName, t('requests.doctorPrefix')) }) : undefined);
            const chamber = item.chamber_id ? chamberNames[item.chamber_id] ?? t('requests.chamberUnavailable') : t('requests.anyChamber');
            const when = new Intl.DateTimeFormat(dateLocale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(item.created_at));
            const preferredDate = item.preferred_date ? new Intl.DateTimeFormat(dateLocale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${item.preferred_date}T12:00:00Z`)) : null;
            const busy = updatingId === item.id;

            return (
              <article key={item.id} className="rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(29,78,216,0.05)]">
                <Link href={`/doctor/requests/${item.id}`} className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0 break-words text-[16px] font-semibold leading-[22px] text-neutral-950">{item.patient_name}</span>
                    <span className={'shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ' + REQUEST_STATUS_STYLE[item.status]}>{statusLabel(item.status)}</span>
                  </span>
                  <span className="mt-1.5 block text-[13px] leading-[18px] text-neutral-600">
                    {[when, preferredDate && `📅 ${preferredDate}`, preferredTime, chamber].filter(Boolean).join(' · ')}
                  </span>
                  {item.message && <span className="mt-2 line-clamp-2 block whitespace-pre-wrap break-words text-[14px] leading-[22px] text-neutral-800">{item.message}</span>}
                </Link>

                {failedId === item.id && <p role="alert" className="mt-3 text-[12px] text-emergency-700">{t('requests.updateFailed')}</p>}

                {item.status !== 'completed' && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <a href={telHref(item.patient_phone)} onClick={() => rememberCall(item.id)} className={BTN_PRIMARY} aria-label={t('requests.callName', { name: item.patient_name }) + ' · ' + displayPhone(item.patient_phone)}>
                      <Phone className="h-[18px] w-[18px]" aria-hidden />
                      {item.status === 'new' ? t('requests.call') : t('requests.callAgain')}
                    </a>
                    {item.status === 'contacted' ? (
                      <button type="button" onClick={() => void markHandled(item.id)} disabled={Boolean(updatingId)} className={BTN_OUTLINE + ' disabled:cursor-wait disabled:opacity-50'}>
                        <Check className="h-[18px] w-[18px]" aria-hidden />
                        {busy ? t('requests.updating') : t('requests.markHandledShort')}
                      </button>
                    ) : wa ? (
                      <a href={wa} target="_blank" rel="noopener noreferrer" className={BTN_OUTLINE}>
                        <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
                        {t('requests.whatsapp')}
                      </a>
                    ) : (
                      <Link href={`/doctor/requests/${item.id}`} className={BTN_OUTLINE}>{t('requests.detailTitle')}</Link>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
