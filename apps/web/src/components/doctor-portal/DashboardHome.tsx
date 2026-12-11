'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BadgeCheck, BarChart3, Briefcase, CheckCircle2, GraduationCap, IndianRupee, Languages, Pencil } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { Notice } from '@/components/auth/ui';
import { COMPLETENESS_KEYS } from '@/lib/doctor-portal';
import type { DoctorOverview } from '@/lib/queries/doctor-overview';
import {
  CARD, ChamberCard, OverviewHeader, ShareButton, StatTriplet, StatusPill, VerifiedBadgeOnAvatar, feeSummary, rupees,
} from '@/components/doctor-portal/overview-ui';
import { UserAvatar } from '@/components/shared/UserAvatar';

type Props = DoctorOverview & { displayName: string };

function SectionTitle({ Icon, title, editLabel }: { Icon?: typeof Languages; title: string; editLabel: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        {Icon && <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-dp-tint text-dp-primary"><Icon className="h-4 w-4" aria-hidden /></span>}
        <h2 className="text-[17px] font-extrabold text-dp-ink">{title}</h2>
      </div>
      <Link href="/doctor/profile/edit" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-dp-line bg-white px-3.5 text-[12px] font-bold text-dp-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
        <Pencil className="h-3.5 w-3.5" aria-hidden />{editLabel}
      </Link>
    </div>
  );
}

/** Doctor Home: identity, real activity numbers, and the sections a doctor edits most often. */
export function DashboardHome(p: Props) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [expandedBio, setExpandedBio] = useState(false);

  const setHidden = async (next: boolean) => {
    setBusy(true);
    setFailed(false);
    const { error } = await createClient().rpc('doctor_set_hidden', { p_hidden: next });
    setBusy(false);
    if (error) {
      setFailed(true);
      return;
    }
    setConfirming(false);
    router.refresh();
  };

  const publicVisible = p.status === 'verified' && !p.hidden;
  const showVerified = p.status === 'verified' && !p.registrationUnverified;
  const statusLabel =
    p.status === 'verified'
      ? p.registrationUnverified ? t('home.status.registrationReview') : t('profile.verified')
      : t(`home.status.${p.status}`);

  const activeChambers = p.chambers.filter((c) => c.is_active);
  const chamberCards = (activeChambers.length ? activeChambers : p.chambers).slice(0, 2);
  const fee = feeSummary(p.chambers);
  const feeText = fee ? (fee.min === fee.max ? rupees(fee.min) : rupees(fee.min) + ' – ' + rupees(fee.max)) : null;
  const complete = p.completeness >= 100;

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 pb-5 pt-2">
      <OverviewHeader photoUrl={p.photoUrl} name={p.displayName} extra={<ShareButton slug={p.slug} name={p.displayName} enabled={publicVisible} />} />

      <section className="flex items-start gap-3.5">
        <div className="relative shrink-0">
          <UserAvatar src={p.photoUrl} name={p.displayName} className="h-[92px] w-[92px] text-[30px] ring-4 ring-white shadow-md" />
          <VerifiedBadgeOnAvatar show={showVerified} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-1.5 break-words text-[24px] font-extrabold leading-tight tracking-tight text-dp-ink">
            {p.displayName}
            {showVerified && <BadgeCheck className="h-6 w-6 shrink-0 text-dp-primary" aria-label={t('profile.verified')} />}
          </h1>
          <p className="mt-0.5 text-[14px] font-medium text-dp-body">{p.specialty || t('profile.notAdded')}</p>
          {p.degrees.length > 0 && (
            <p className="mt-1.5 flex items-start gap-1.5 text-[13px] leading-5 text-dp-body">
              <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-dp-primary" aria-hidden /><span>{p.degrees.join(', ')}</span>
            </p>
          )}
          {p.experienceYears > 0 && (
            <p className="mt-0.5 flex items-start gap-1.5 text-[13px] leading-5 text-dp-body">
              <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-dp-primary" aria-hidden /><span>{t('profile.experience', { years: p.experienceYears })}</span>
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <StatusPill status={p.status} label={statusLabel} />
            {p.hidden && <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[12px] font-bold text-slate-700">{t('home.status.hidden')}</span>}
          </div>
        </div>
      </section>

      <StatTriplet views={p.views} ratingAvg={p.ratingAvg} ratingCount={p.ratingCount} patientRequests={p.patientRequests} />

      {!complete && (
        <section className={CARD + ' p-4'}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-extrabold text-dp-ink">{t('profile.completenessTitle')}</h2>
            <span className="text-[22px] font-extrabold tabular-nums text-dp-ink">{p.completeness}%</span>
          </div>
          <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-dp-tint" role="progressbar" aria-label={t('profile.completenessTitle')} aria-valuenow={p.completeness} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400" style={{ width: p.completeness + '%' }} />
          </div>
          {p.missing.length > 0 && (
            <>
              <p className="mt-3 text-[13px] font-semibold text-dp-ink">{t('home.missingTitle')}</p>
              <ul className="mt-1 list-disc pl-5 text-[13px] leading-6 text-dp-body">
                {COMPLETENESS_KEYS.filter((k) => p.missing.includes(k)).map((k) => <li key={k}>{t(`home.missing.${k}`)}</li>)}
              </ul>
            </>
          )}
          <Link href="/doctor/profile/edit" className="mt-3 inline-flex min-h-11 items-center text-[13px] font-bold text-dp-action focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
            {t('profile.completeNow')} →
          </Link>
        </section>
      )}

      <section className="flex items-center gap-3 rounded-2xl border border-dp-line bg-gradient-to-r from-dp-wash via-white to-dp-wash p-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-dp-tint text-dp-primary"><BarChart3 className="h-6 w-6" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-extrabold text-dp-ink">{t('profile.performanceTitle')}</h2>
          <p className="mt-0.5 text-[12px] leading-4 text-dp-muted">{t('profile.performanceHint')}</p>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700">{t('profile.comingSoon')}</span>
      </section>

      <section className="space-y-2">
        <SectionTitle title={t('profile.about')} editLabel={t('profile.editShort')} />
        {p.bio ? (
          <div>
            <p className={'whitespace-pre-line text-[14px] leading-6 text-dp-body ' + (expandedBio ? '' : 'line-clamp-3')}>{p.bio}</p>
            {p.bio.length > 140 && (
              <button type="button" onClick={() => setExpandedBio((v) => !v)} aria-expanded={expandedBio} className="min-h-11 text-[13px] font-bold text-dp-action">
                {expandedBio ? t('profile.readLess') : t('profile.readMore')}
              </button>
            )}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-dp-line bg-dp-wash p-3 text-[13px] text-dp-muted">{t('profile.noBio')}</p>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[17px] font-extrabold text-dp-ink">{t('profile.myChambers')} ({p.activeChambers})</h2>
          <Link href="/doctor/chambers" className="inline-flex min-h-11 items-center text-[13px] font-bold text-dp-action focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">{t('profile.manageAll')} →</Link>
        </div>
        {chamberCards.length > 0 ? (
          <div className="space-y-2.5">{chamberCards.map((c) => <ChamberCard key={c.id} chamber={c} callable />)}</div>
        ) : (
          <div className="rounded-2xl border border-dashed border-dp-line bg-white p-4 text-center">
            <p className="text-[14px] font-semibold text-dp-ink">{t('profile.noChambers')}</p>
            <Link href="/doctor/chambers" className="mt-2 inline-flex min-h-11 items-center justify-center rounded-xl bg-dp-action px-4 text-[13px] font-bold text-white active:bg-dp-action-dark">{t('profile.addChamber')}</Link>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <SectionTitle Icon={Languages} title={t('profile.languages')} editLabel={t('profile.editShort')} />
        {p.languages.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {p.languages.map((l) => <li key={l} className="rounded-full border border-dp-line bg-dp-wash px-3.5 py-2 text-[13px] font-semibold text-dp-ink">{l}</li>)}
          </ul>
        ) : (
          <p className="text-[13px] text-dp-muted">{t('profile.notAdded')}</p>
        )}
      </section>

      <section className="space-y-1.5">
        <SectionTitle Icon={IndianRupee} title={t('profile.consultationFee')} editLabel={t('profile.editShort')} />
        {feeText ? (
          <p className="text-[28px] font-extrabold tabular-nums text-dp-ink">
            {feeText}
            {fee && fee.min === fee.max && <span className="ml-1.5 text-[14px] font-medium text-dp-muted">{t('profile.perConsultation')}</span>}
          </p>
        ) : (
          <p className="text-[13px] text-dp-muted">{t('profile.notAdded')}</p>
        )}
      </section>

      {complete && (
        <section className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-gradient-to-r from-life-50 to-white p-4" role="status">
          <CheckCircle2 className="h-9 w-9 shrink-0 text-emerald-600" aria-hidden />
          <div className="min-w-0">
            <p className="text-[15px] font-extrabold text-emerald-900">{t('home.completeTitle')}</p>
            <p className="text-[13px] text-emerald-800">{t('home.completeBody')}</p>
          </div>
        </section>
      )}

      <section className={CARD + ' p-4'}>
        <h2 className="text-[15px] font-extrabold text-dp-ink">{t('home.visibility.title')}</h2>
        <p className="mt-1 text-[13px] leading-5 text-dp-body">{p.hidden ? t('home.visibility.hiddenBody') : t('home.visibility.visibleBody')}</p>
        {failed && <div className="mt-3"><Notice>{t('home.visibility.failed')}</Notice></div>}
        {publicVisible && (
          <Link href={`/doctors/${p.slug}`} className="mt-3 flex h-12 items-center justify-center rounded-xl bg-dp-action text-[14px] font-bold text-white active:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2">
            {t('home.viewPublic')}
          </Link>
        )}
        {p.hidden ? (
          <button type="button" disabled={busy} onClick={() => setHidden(false)} className="mt-3 flex h-12 w-full items-center justify-center rounded-xl bg-dp-action text-[14px] font-bold text-white disabled:opacity-40">
            {t('home.visibility.show')}
          </button>
        ) : confirming ? (
          <div className="mt-3 rounded-xl bg-dp-wash p-3">
            <p className="text-[14px] font-semibold text-dp-ink">{t('home.visibility.hideConfirmTitle')}</p>
            <p className="mt-1 text-[13px] leading-5 text-dp-body">{t('home.visibility.hideConfirmBody')}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} onClick={() => setHidden(true)} className="h-12 flex-1 rounded-xl bg-emergency-600 text-[14px] font-bold text-white disabled:opacity-40">{t('home.visibility.confirmHide')}</button>
              <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="h-12 flex-1 rounded-xl border border-dp-line bg-white text-[14px] font-bold text-dp-ink">{t('home.visibility.cancel')}</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="mt-3 flex h-12 w-full items-center justify-center rounded-xl border border-dp-line bg-white text-[14px] font-bold text-dp-ink active:bg-dp-wash">
            {t('home.visibility.hide')}
          </button>
        )}
      </section>
    </main>
  );
}
