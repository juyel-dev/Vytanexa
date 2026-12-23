'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronLeft, MessageCircle, Phone } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { useResolvedLocale } from '@/lib/i18n-client';
import type { DoctorLead } from '@/lib/queries/doctor-portal';
import { displayPhone, doctorDisplayName, rememberCall, telHref, whatsappHref } from '@/lib/doctor-requests';
import { updateLeadStatus } from '@/lib/doctor-requests-client';
import { RequestOutcome } from '@/components/doctor-portal/RequestOutcome';
import { canRecordOutcome, type Outcome } from '@/lib/lead-outcome';
import { CallFollowUp } from '@/components/doctor-portal/CallFollowUp';
import { REQUEST_STATUS_STYLE } from '@/components/doctor-portal/DoctorRequestsList';
import { CARD } from '@/components/doctor-portal/overview-ui';

type Props = { lead: DoctorLead; chamberName: string | null; doctorName?: string; outcome?: Outcome | null };

const STEPS = ['received', 'contacted', 'handled'] as const;

export function DoctorRequestDetail({ lead, chamberName, doctorName, outcome = null }: Props) {
  const t = useT('doctorPortal');
  const locale = useResolvedLocale();
  const dateLocale = locale === 'bn' ? 'bn-IN' : locale === 'hi' ? 'hi-IN' : 'en-IN';
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const wa = whatsappHref(lead.patient_phone, doctorName ? t('requests.whatsappPrefill', { patient: lead.patient_name, doctor: doctorDisplayName(doctorName, t('requests.doctorPrefix')) }) : undefined);
  const initials = lead.patient_name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase();
  const when = new Intl.DateTimeFormat(dateLocale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(lead.created_at));
  const preferred = ({ morning: t('requests.preferredTime.morning'), afternoon: t('requests.preferredTime.afternoon'), evening: t('requests.preferredTime.evening'), any: t('requests.preferredTime.any') } as Record<string, string>)[lead.preferred_time ?? ''] ?? null;
  const preferredDate = lead.preferred_date ? new Intl.DateTimeFormat(dateLocale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${lead.preferred_date}T12:00:00Z`)) : null;
  const preferredWhen = [preferredDate, preferred].filter(Boolean).join(' · ');
  const statusText = ({ new: t('requests.status.new'), contacted: t('requests.status.contacted'), completed: t('requests.status.completed'), cancelled: t('requests.status.cancelled'), spam: t('requests.status.spam') } as const)[lead.status];
  const stepLabel = { received: t('requests.progressReceived'), contacted: t('requests.progressContacted'), handled: t('requests.progressHandled') };
  // index of the last step reached: 0 received, 1 contacted, 2 handled
  const reached = lead.status === 'completed' ? 2 : lead.status === 'contacted' ? 1 : 0;
  const next = lead.status === 'new' ? 'contacted' : lead.status === 'contacted' ? 'completed' : null;

  const advance = async () => {
    if (!next || busy) return;
    setBusy(true);
    setFailed(false);
    const ok = await updateLeadStatus(lead.id, next);
    setBusy(false);
    if (!ok) {
      setFailed(true);
      return;
    }
    router.refresh();
  };

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 pb-8 pt-2 sm:px-5">
      <Link href="/doctor/requests" className="-ml-2 inline-flex min-h-11 items-center gap-1 self-start rounded-lg px-2 text-[14px] font-semibold text-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
        <ChevronLeft className="h-5 w-5" aria-hidden />
        {t('requests.backToList')}
      </Link>

      <CallFollowUp requests={[{ id: lead.id, name: lead.patient_name, status: lead.status }]} />

      <section className={CARD + ' flex flex-col gap-4 p-4'}>
        <div className="flex items-center gap-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-dp-wash text-[20px] font-bold text-dp-action-dark" aria-hidden>{initials}</span>
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-[20px] font-semibold leading-[26px] text-neutral-950">{lead.patient_name}</h1>
            <p className="text-[13px] leading-[18px] text-neutral-600">{when}</p>
          </div>
          <span className={'shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ' + REQUEST_STATUS_STYLE[lead.status]}>{statusText}</span>
        </div>

        <div>
          <p className="text-[12px] font-semibold leading-4 text-neutral-600">{t('requests.phone')}</p>
          <p className="text-[22px] font-semibold leading-[30px] tracking-[0.5px] tabular-nums text-neutral-950">{displayPhone(lead.patient_phone)}</p>
        </div>

        <div className="flex flex-col gap-2">
          <a
            href={telHref(lead.patient_phone)}
            onClick={() => rememberCall(lead.id)}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-dp-action text-[16px] font-semibold text-white transition-colors hover:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2"
          >
            <Phone className="h-5 w-5" aria-hidden />
            {t('requests.callName', { name: lead.patient_name })}
          </a>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dp-action bg-white text-[15px] font-semibold text-dp-action-dark transition-colors hover:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
              <MessageCircle className="h-5 w-5" aria-hidden />
              {t('requests.whatsappLong')}
            </a>
          )}
        </div>
      </section>

      <section className={CARD + ' divide-y divide-neutral-100 px-4'} aria-label={t('requests.detailTitle')}>
        {preferredWhen && (
          <div className="flex min-h-12 items-center justify-between gap-3">
            <span className="text-[13px] text-neutral-600">{t('requests.preferredLabel')}</span>
            <span className="text-[14px] font-semibold text-neutral-900">{preferredWhen}</span>
          </div>
        )}
        <div className="flex min-h-12 items-center justify-between gap-3">
          <span className="text-[13px] text-neutral-600">{t('requests.chamber')}</span>
          <span className="text-right text-[14px] font-semibold text-neutral-900">{chamberName ?? t('requests.anyChamber')}</span>
        </div>
        <div className="flex min-h-12 items-center justify-between gap-3">
          <span className="text-[13px] text-neutral-600">{t('requests.sentFrom')}</span>
          <span className="text-right text-[14px] font-semibold text-neutral-900">{t('requests.sentFromValue')}</span>
        </div>
      </section>

      {lead.message && (
        <section className={CARD + ' p-4'}>
          <p className="text-[12px] font-semibold leading-4 text-neutral-600">{t('requests.messageLabel')}</p>
          <p className="mt-1.5 whitespace-pre-wrap break-words text-[15px] leading-[25px] text-neutral-900">{lead.message}</p>
        </section>
      )}

      <section className={CARD + ' p-4'} aria-label={t('requests.detailTitle')}>
        <ol className="flex items-start">
          {STEPS.map((step, index) => {
            // received is always done; each later step is done once its status is reached, and the next one is current.
            const done = index <= reached;
            const current = !done && index === reached + 1;
            return (
              <li key={step} className="contents">
                {index > 0 && <span aria-hidden className={'mt-[13px] h-0.5 flex-1 ' + (done ? 'bg-emerald-500' : 'bg-neutral-200')} />}
                <span className="flex w-[72px] flex-col items-center gap-1.5 text-center" aria-current={current ? 'step' : undefined}>
                  <span
                    className={
                      'flex h-7 w-7 items-center justify-center rounded-full ' +
                      (done ? 'bg-emerald-500 text-white' : current ? 'border-[3px] border-dp-primary bg-white' : 'border-2 border-neutral-300 bg-white')
                    }
                  >
                    {done && <Check className="h-4 w-4" strokeWidth={3} aria-hidden />}
                  </span>
                  <span className={'text-[12px] leading-4 ' + (current ? 'font-bold text-dp-action-dark' : 'font-semibold text-neutral-700')}>{stepLabel[step]}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {canRecordOutcome(lead.status) && <RequestOutcome leadId={lead.id} initial={outcome} />}

      <p className="text-[12px] leading-[17px] text-neutral-600">{t('requests.privateNote')}</p>

      {failed && <p role="alert" className="text-[12px] font-semibold text-emergency-700">{t('requests.updateFailed')}</p>}

      {next && (
        <button
          type="button"
          onClick={() => void advance()}
          disabled={busy}
          className="flex min-h-[52px] items-center justify-center rounded-2xl bg-dp-ink text-[16px] font-semibold text-white transition-opacity disabled:cursor-wait disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2"
        >
          {busy ? t('requests.updating') : next === 'contacted' ? t('requests.markContacted') : t('requests.markCompleted')}
        </button>
      )}
    </main>
  );
}
