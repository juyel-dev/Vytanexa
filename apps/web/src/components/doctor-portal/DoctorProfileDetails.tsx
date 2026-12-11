'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, BadgeCheck, BarChart3, Briefcase, ChevronDown, Eye, GraduationCap, IndianRupee, Languages, Pencil, PartyPopper, Settings, ShieldCheck, Star, Users, CheckCircle2 } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { UserAvatar } from '@/components/shared/UserAvatar';
import type { DoctorOverview } from '@/lib/queries/doctor-overview';
import { ChamberRow, ShareButton, compactNumber, feeSummary, rupees } from '@/components/doctor-portal/overview-ui';

type Props = DoctorOverview & { name: string };

const CARD = 'rounded-2xl border border-dp-line bg-white shadow-[0_2px_10px_rgba(29,78,216,0.05)]';
const ICON_BTN = 'flex h-12 w-12 items-center justify-center rounded-full border border-dp-line bg-white text-dp-primary shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary';

function EditPill({ href = '/doctor/profile/edit' }: { href?: string }) {
  const t = useT('doctorPortal');
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-dp-line bg-dp-wash px-4 text-[15px] font-semibold text-dp-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
      <Pencil className="h-4 w-4" aria-hidden />{t('ref.edit')}
    </Link>
  );
}

/** Profile details — laid out exactly as the approved detailed-profile reference. */
export function DoctorProfileDetails(p: Props) {
  const t = useT('doctorPortal');
  const [expanded, setExpanded] = useState(false);
  const publicVisible = p.status === 'verified' && !p.hidden;
  const showVerified = p.status === 'verified' && !p.registrationUnverified;
  const fee = feeSummary(p.chambers);
  const activeRows = p.chambers.filter((c) => c.is_active);
  const chamberRows = (activeRows.length ? activeRows : p.chambers).slice(0, 2);
  const complete = p.completeness >= 100;

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 pb-5 pt-2">
      <header className="flex items-center justify-between gap-2 pb-1 pt-2">
        <Link href="/doctor/profile" aria-label={t('ref.back')} className={ICON_BTN}><ArrowLeft className="h-6 w-6" aria-hidden /></Link>
        <Link href="/doctor" aria-label="Vytanexa" className="flex min-h-11 items-center gap-2">
          <Image src="/brand/vytanexa-symbol.svg" alt="" width={36} height={36} priority />
          <span className="text-[22px] font-extrabold tracking-tight text-dp-primary">Vytanexa</span>
        </Link>
        <div className="flex items-center gap-2">
          <ShareButton slug={p.slug} name={p.name} enabled={publicVisible} />
          <span aria-hidden className="hidden" />
          <button type="button" disabled aria-label={t('ref.settings')} title={t('ref.soon')} className={ICON_BTN + ' disabled:cursor-not-allowed'}><Settings className="h-6 w-6" aria-hidden /></button>
        </div>
      </header>

      <section className="flex items-start gap-4">
        <div className="relative shrink-0">
          <UserAvatar src={p.photoUrl} name={p.name} className="h-[112px] w-[112px] text-[36px] ring-4 ring-white shadow-md" />
          {showVerified && <span className="absolute bottom-1 right-0 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white"><CheckCircle2 className="h-5 w-5" aria-hidden /></span>}
        </div>
        <div className="min-w-0 flex-1 pt-1">
          <h1 className="flex flex-wrap items-center gap-2 break-words text-[30px] font-extrabold leading-9 tracking-tight text-dp-ink">
            {p.name}{showVerified && <BadgeCheck className="h-7 w-7 shrink-0 text-dp-primary" aria-label={t('profile.verified')} />}
          </h1>
          <p className="text-[18px] text-dp-body">{p.specialty || t('ref.notAdded')}</p>
          {p.degrees.length > 0 && <p className="mt-1 flex items-center gap-2 text-[16px] text-dp-body"><GraduationCap className="h-5 w-5 shrink-0 text-dp-ink" aria-hidden />{p.degrees.join(', ')}</p>}
          {p.experienceYears > 0 && <p className="mt-0.5 flex items-center gap-2 text-[16px] text-dp-body"><Briefcase className="h-5 w-5 shrink-0 text-dp-ink" aria-hidden />{t('ref.yearsPlusExp', { years: p.experienceYears })}</p>}
          {showVerified && <span className="mt-2 inline-flex items-center gap-2 rounded-full bg-emerald-50 py-1 pl-1 pr-4 text-[16px] font-semibold text-emerald-800"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white"><ShieldCheck className="h-4 w-4" aria-hidden /></span>{t('ref.verifiedDoctor')}</span>}
        </div>
      </section>

      <section className={CARD + ' grid grid-cols-3 divide-x divide-dp-line py-4'}>
        <div className="px-2 text-center">
          <Eye className="mx-auto h-6 w-6 text-dp-primary" aria-hidden />
          <p className="mt-1 text-[26px] font-extrabold tabular-nums leading-8 text-dp-ink">{compactNumber(p.views)}</p>
          <p className="text-[13px] text-dp-body">{t('ref.profileViews')}</p>
        </div>
        <div className="px-2 text-center">
          <Star className="mx-auto h-6 w-6 fill-amber-400 text-amber-400" aria-hidden />
          <p className="mt-1 text-[26px] font-extrabold tabular-nums leading-8 text-dp-ink">{p.ratingCount > 0 && p.ratingAvg !== null ? p.ratingAvg.toFixed(1) : '—'}</p>
          <p className="text-[13px] text-dp-body">{t('ref.rating', { count: p.ratingCount })}</p>
        </div>
        <div className="px-2 text-center">
          <Users className="mx-auto h-6 w-6 text-dp-primary" aria-hidden />
          <p className="mt-1 text-[26px] font-extrabold tabular-nums leading-8 text-dp-ink">{compactNumber(p.patientRequests)}</p>
          <p className="text-[13px] text-dp-body">{t('ref.patientsReached')}</p>
        </div>
      </section>

      <section className="flex items-center gap-3 rounded-2xl border border-dp-line bg-dp-wash p-4">
        <BarChart3 className="h-11 w-11 shrink-0 text-dp-primary" strokeWidth={1.8} aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-extrabold text-dp-ink">{t('ref.performance')}</h2>
          <p className="text-[14px] text-dp-body">{t('ref.performanceHint')}</p>
        </div>
        <span title={t('ref.soon')} aria-disabled="true" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[15px] font-semibold text-dp-primary shadow-sm">{t('ref.viewInsights')} →</span>
      </section>

      <section className="space-y-1.5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[22px] font-extrabold text-dp-ink">{t('ref.aboutMe')}</h2>
          <EditPill />
        </div>
        {p.bio ? (
          <>
            <p className={'whitespace-pre-line text-[17px] leading-7 text-dp-body ' + (expanded ? '' : 'line-clamp-3')}>{p.bio}</p>
            {p.bio.length > 140 && <button type="button" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} className="inline-flex min-h-11 items-center gap-1 text-[16px] font-semibold text-dp-primary">{expanded ? t('ref.readLess') : t('ref.readMore')}<ChevronDown className={'h-5 w-5 ' + (expanded ? 'rotate-180' : '')} aria-hidden /></button>}
          </>
        ) : <p className="text-[15px] text-dp-body">{t('ref.noBio')}</p>}
      </section>

      <section className={CARD + ' overflow-hidden'}>
        <div className="flex items-center justify-between gap-3 bg-dp-wash px-4 py-3">
          <h2 className="flex items-center gap-2.5 text-[18px] font-bold text-dp-ink"><Briefcase className="h-6 w-6 text-dp-primary" aria-hidden />{t('ref.myChambers')}</h2>
          <Link href="/doctor/chambers" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-dp-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">{t('ref.manageAll')} →</Link>
        </div>
        {chamberRows.length > 0 ? (
          <div className="divide-y divide-dp-line">{chamberRows.map((c) => <ChamberRow key={c.id} chamber={c} variant="call" />)}</div>
        ) : (
          <div className="p-4 text-center">
            <p className="text-[15px] font-semibold text-dp-ink">{t('ref.noChambers')}</p>
            <Link href="/doctor/chambers" className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-dp-action px-4 text-[14px] font-bold text-white">{t('ref.addChamber')}</Link>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2.5 text-[20px] font-extrabold text-dp-ink"><Languages className="h-6 w-6 text-dp-primary" aria-hidden />{t('ref.languages')}</h2>
          <EditPill />
        </div>
        {p.languages.length > 0 ? (
          <ul className="flex flex-wrap gap-2.5">
            {p.languages.map((l, i) => <li key={l} className={'rounded-full border px-5 py-2 text-[16px] ' + (i === 0 ? 'border-dp-primary bg-dp-wash text-dp-ink' : 'border-dp-line bg-dp-wash text-dp-ink')}>{l}</li>)}
          </ul>
        ) : <p className="text-[15px] text-dp-body">{t('ref.notAdded')}</p>}
      </section>

      <section className="space-y-1">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2.5 text-[20px] font-extrabold text-dp-ink"><IndianRupee className="h-6 w-6 text-dp-primary" aria-hidden />{t('ref.fee')}</h2>
          <EditPill href="/doctor/chambers" />
        </div>
        {fee ? (
          <p className="text-[34px] font-extrabold tabular-nums leading-10 text-dp-ink">
            {fee.min === fee.max ? rupees(fee.min) : rupees(fee.min) + ' – ' + rupees(fee.max)}
            <span className="ml-2 text-[16px] font-normal text-dp-body">{t('ref.perConsultation')}</span>
          </p>
        ) : <p className="text-[15px] text-dp-body">{t('ref.notAdded')}</p>}
      </section>

      {complete ? (
        <section role="status" className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4">
          <CheckCircle2 className="h-11 w-11 shrink-0 text-emerald-600" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-[18px] font-extrabold text-emerald-900">{t('ref.completeTitle')}</p>
            <p className="text-[15px] text-emerald-800">{t('ref.completeBody')}</p>
          </div>
          <PartyPopper className="h-9 w-9 shrink-0 text-amber-500" aria-hidden />
        </section>
      ) : (
        <section className="flex items-center justify-between gap-3 rounded-2xl bg-dp-wash p-4">
          <div className="min-w-0">
            <p className="text-[18px] font-extrabold text-dp-ink">{t('ref.completenessTitle')} {p.completeness}%</p>
            <p className="text-[14px] text-dp-body">{t('ref.completenessSub')}</p>
          </div>
          <Link href="/doctor/profile/edit" className="inline-flex min-h-11 shrink-0 items-center text-[15px] font-semibold text-dp-primary">{t('ref.completeNow')} →</Link>
        </section>
      )}
    </main>
  );
}
