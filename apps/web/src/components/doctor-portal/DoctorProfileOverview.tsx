'use client';

import Link from 'next/link';
import { BarChart3, Building2, ChevronRight, Eye, GraduationCap, Languages, MessageSquareText, Pencil, ShieldCheck, Settings, Star, Stethoscope, Wallet, Briefcase, type LucideIcon } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { UserAvatar } from '@/components/shared/UserAvatar';
import type { DoctorOverview } from '@/lib/queries/doctor-overview';
import { ChamberRow, DrName, OverviewHeader, compactNumber, feeSummary, rupees } from '@/components/doctor-portal/overview-ui';

type Props = DoctorOverview & { name: string };

const CARD = 'overflow-hidden rounded-[24px] border border-neutral-200/80 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)]';

function Row({ Icon, label, value, href, last }: { Icon: LucideIcon; label: string; value: string; href: string; last?: boolean }) {
  return (
    <Link
      href={href}
      className={'group flex min-h-[68px] items-center gap-3.5 px-4 py-3 transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-dp-primary ' + (last ? '' : 'border-b border-neutral-100')}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600 transition-colors group-hover:bg-white">
        <Icon className="h-[17px] w-[17px]" strokeWidth={1.8} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-medium leading-4 text-neutral-500">{label}</span>
        <span className="mt-0.5 block break-words text-[14px] font-semibold leading-5 text-neutral-900">{value}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

function ToolRow({ Icon, iconClass, title, sub, href, soon, last }: { Icon: LucideIcon; iconClass: string; title: string; sub: string; href?: string; soon: string; last?: boolean }) {
  const border = last ? '' : ' border-b border-neutral-100';
  const inner = (
    <>
      <span className={'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 ' + iconClass}>
        <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold leading-5 text-neutral-900">{title}</span>
        <span className="mt-0.5 block text-[12px] leading-4 text-neutral-600">{sub}</span>
      </span>
      {href ? (
        <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
      ) : (
        <span className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-600">{soon}</span>
      )}
    </>
  );
  const cls = 'flex min-h-[68px] items-center gap-3.5 px-4 py-3' + border;
  return href ? (
    <Link href={href} className={cls + ' transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-dp-primary'}>
      {inner}
    </Link>
  ) : (
    <div className={cls + ' opacity-80'} aria-disabled="true">
      {inner}
    </div>
  );
}

/** Doctor-facing profile overview: calm hierarchy, clear identity, and concise management surfaces. */
export function DoctorProfileOverview(p: Props) {
  const t = useT('doctorPortal');
  const publicVisible = p.status === 'verified' && !p.hidden;
  const showVerified = p.status === 'verified' && !p.registrationUnverified;
  const fee = feeSummary(p.chambers);
  const feeText = !fee ? t('ref.notAdded') : fee.min === fee.max ? rupees(fee.min) : rupees(fee.min) + ' – ' + rupees(fee.max);
  const degreeText = p.degrees.length ? p.degrees.join(', ') : t('ref.notAdded');
  const activeRows = p.chambers.filter((c) => c.is_active);
  const chamberRows = (activeRows.length ? activeRows : p.chambers).slice(0, 2);
  const publicHref = '/doctors/' + encodeURIComponent(p.slug);

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-6 px-4 pb-8 pt-1 sm:px-5">
      <OverviewHeader />

      <section className="space-y-1">
        <h1 className="text-[28px] font-semibold leading-8 tracking-[-0.035em] text-neutral-950">{t('ref.myProfile')}</h1>
        <p className="text-[14px] leading-5 text-neutral-500">{t('ref.subtitle')}</p>
      </section>

      <section className="rounded-[28px] border border-neutral-200/80 bg-white p-4 shadow-[0_4px_24px_rgba(15,23,42,0.045)] sm:p-5">
        <div className="flex items-start gap-4">
          <Link href="/doctor/profile/details" aria-label={p.name} className="relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2">
            <UserAvatar src={p.photoUrl} name={p.name} className="h-[76px] w-[76px] text-[26px] ring-1 ring-neutral-200 shadow-sm" />
            {showVerified && (
              <span className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-[2.5px] border-white bg-emerald-500 text-white">
                <ShieldCheck className="h-4 w-4" aria-hidden />
              </span>
            )}
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <Link href="/doctor/profile/details" className="min-w-0 flex-1">
                <h2 className="break-words text-[22px] font-semibold leading-[1.18] tracking-[-0.025em] text-neutral-950 sm:text-[24px]">
                  <DrName name={p.name} />
                </h2>
                <p className="mt-1 text-[14px] leading-5 text-neutral-600">{p.specialty || t('ref.notAdded')}</p>
              </Link>
              <Link
                href="/doctor/profile/edit"
                aria-label={t('ref.editProfile')}
                title={t('ref.editProfile')}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary"
              >
                <Pencil className="h-[17px] w-[17px]" strokeWidth={1.8} aria-hidden />
              </Link>
            </div>

            {showVerified && (
              <span className="mt-3 inline-flex min-h-7 items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                {t('ref.verifiedDoctor')}
              </span>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-neutral-100 pt-4 text-[13px] text-neutral-600">
          <span className="inline-flex items-center gap-2">
            <Star className="h-[17px] w-[17px] fill-amber-400 text-amber-400" aria-hidden />
            <span><b className="font-semibold text-neutral-900">{p.ratingCount > 0 && p.ratingAvg !== null ? p.ratingAvg.toFixed(1) : '—'}</b> {t('ref.reviewsCount', { count: p.ratingCount })}</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <Eye className="h-[17px] w-[17px] text-neutral-500" strokeWidth={1.8} aria-hidden />
            <span>{t('ref.profileViewsK', { views: compactNumber(p.views) })}</span>
          </span>
        </div>
      </section>

      <section className="rounded-[24px] bg-[#F5F6F8] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold leading-5 text-neutral-900">
              <BarChart3 className="h-[18px] w-[18px] text-neutral-600" strokeWidth={1.8} aria-hidden />
              {t('ref.completenessTitle')}
            </h2>
            <p className="mt-1.5 max-w-[260px] text-[13px] leading-5 text-neutral-500">{t('ref.completenessSub')}</p>
          </div>
          <span className="shrink-0 text-[26px] font-semibold leading-8 tracking-tight tabular-nums text-neutral-950">{p.completeness}%</span>
        </div>
        <div
          className="mt-4 h-[7px] overflow-hidden rounded-full bg-neutral-200"
          role="progressbar"
          aria-label={t('ref.completenessTitle')}
          aria-valuenow={p.completeness}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-dp-primary transition-[width] duration-500" style={{ width: p.completeness + '%' }} />
        </div>
        {p.completeness < 100 && (
          <div className="mt-3 flex justify-end">
            <Link href="/doctor/profile/edit" className="inline-flex min-h-10 items-center gap-1 text-[14px] font-semibold text-dp-primary transition-colors hover:text-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
              {t('ref.completeNow')} <span aria-hidden>→</span>
            </Link>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold tracking-tight text-neutral-950">{t('ref.profInfo')}</h2>
        <div className={CARD}>
          <Row Icon={Stethoscope} label={t('ref.speciality')} value={p.specialty || t('ref.notAdded')} href="/doctor/profile/edit" />
          <Row Icon={Languages} label={t('ref.languages')} value={p.languages.length ? p.languages.join(', ') : t('ref.notAdded')} href="/doctor/profile/edit" />
          <Row Icon={Wallet} label={t('ref.fee')} value={feeText} href="/doctor/chambers" />
          <Row Icon={Briefcase} label={t('ref.experience')} value={p.experienceYears > 0 ? t('ref.yearsPlus', { years: p.experienceYears }) : t('ref.notAdded')} href="/doctor/profile/edit" />
          <Row Icon={GraduationCap} label={t('ref.education')} value={degreeText} href="/doctor/profile/edit" last />
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700">
              <Building2 className="h-[17px] w-[17px]" strokeWidth={1.8} aria-hidden />
            </span>
            <h2 className="text-[18px] font-semibold tracking-tight text-neutral-950">{t('ref.chambersTitle')}</h2>
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[12px] font-semibold tabular-nums text-neutral-600">{p.activeChambers}</span>
          </div>
          <Link href="/doctor/chambers" className="inline-flex min-h-10 shrink-0 items-center text-[13px] font-semibold text-dp-primary transition-colors hover:text-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
            {t('ref.manageAll')}
          </Link>
        </div>
        {chamberRows.length > 0 ? (
          <div className={CARD + ' divide-y divide-neutral-100'}>{chamberRows.map((c) => <ChamberRow key={c.id} chamber={c} variant="chevron" />)}</div>
        ) : (
          <div className="rounded-[24px] border border-dashed border-neutral-300 bg-white p-5 text-center">
            <p className="text-[14px] font-medium text-neutral-700">{t('ref.noChambers')}</p>
            <Link href="/doctor/chambers" className="mt-3 inline-flex min-h-10 items-center rounded-full bg-dp-action px-4 text-[13px] font-semibold text-white transition-colors hover:bg-dp-action-dark">
              {t('ref.addChamber')}
            </Link>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold tracking-tight text-neutral-950">{t('ref.moreTools')}</h2>
        <div className={CARD}>
          <ToolRow Icon={Star} iconClass="text-amber-500" title={t('ref.reviews')} sub={t('ref.reviewsSub')} href={publicVisible ? publicHref : undefined} soon={t('ref.soon')} />
          <ToolRow Icon={BarChart3} iconClass="text-dp-primary" title={t('ref.insights')} sub={t('ref.insightsSub')} soon={t('ref.soon')} />
          <ToolRow Icon={MessageSquareText} iconClass="text-emerald-600" title={t('ref.qa')} sub={t('ref.qaSub')} soon={t('ref.soon')} />
          <ToolRow Icon={Settings} iconClass="text-neutral-600" title={t('ref.settings')} sub={t('ref.settingsSub')} soon={t('ref.soon')} last />
        </div>
      </section>
    </main>
  );
}
