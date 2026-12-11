'use client';

import Link from 'next/link';
import { BarChart3, Building2, ChevronRight, Clock3, Eye, GraduationCap, Languages, MessageSquareText, Pencil, ShieldCheck, Settings, Star, Stethoscope, UserRound, Wallet, Briefcase, type LucideIcon } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { UserAvatar } from '@/components/shared/UserAvatar';
import type { DoctorOverview } from '@/lib/queries/doctor-overview';
import { ChamberRow, DrName, OverviewHeader, compactNumber, feeSummary, rupees } from '@/components/doctor-portal/overview-ui';

type Props = DoctorOverview & { name: string };

const CARD = 'rounded-2xl border border-dp-line bg-white shadow-[0_2px_10px_rgba(29,78,216,0.05)]';

function Row({ Icon, label, value, href, last }: { Icon: LucideIcon; label: string; value: string; href: string; last?: boolean }) {
  return (
    <Link href={href} className={'flex min-h-[56px] items-center gap-3 px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-dp-primary ' + (last ? '' : 'border-b border-dp-line')}>
      <Icon className="h-5 w-5 shrink-0 text-dp-primary" aria-hidden />
      <span className="w-[38%] shrink-0 text-[15px] text-dp-ink">{label}</span>
      <span className="min-w-0 flex-1 truncate text-[15px] text-dp-body">{value}</span>
      <ChevronRight className="h-5 w-5 shrink-0 text-dp-primary" aria-hidden />
    </Link>
  );
}

function Shortcut({ Icon, iconClass, title, sub, href }: { Icon: LucideIcon; iconClass: string; title: string; sub: string; href?: string }) {
  const inner = (
    <>
      <span className={'flex h-11 w-11 shrink-0 items-center justify-center ' + iconClass}><Icon className="h-7 w-7" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-dp-ink">{title}</span>
        <span className="block text-[12px] leading-4 text-dp-body">{sub}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-dp-primary" aria-hidden />
    </>
  );
  const cls = CARD + ' flex min-h-[72px] items-center gap-2.5 px-3 py-3';
  return href ? <Link href={href} className={cls + ' focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary'}>{inner}</Link> : <div className={cls} aria-disabled="true">{inner}</div>;
}

/** Profile tab — laid out exactly as the approved "My Profile" reference. */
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

  const word = publicVisible ? t('ref.liveWord') : p.hidden ? t('ref.hiddenWord') : t('ref.pendingWord');
  const sub = publicVisible ? t('ref.liveSub') : p.hidden ? t('ref.hiddenSub') : t('ref.pendingSub');
  const live = publicVisible;

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 pb-5 pt-2">
      <OverviewHeader photoUrl={p.photoUrl} name={p.name} online />

      <section>
        <h1 className="text-[30px] font-extrabold leading-9 tracking-tight text-dp-ink">{t('ref.myProfile')}</h1>
        <p className="text-[16px] text-dp-ink">{t('ref.subtitle')}</p>
      </section>

      <section className="rounded-2xl border border-dp-line bg-gradient-to-br from-dp-wash via-white to-dp-tint p-4 shadow-[0_2px_10px_rgba(29,78,216,0.05)]">
        <div className="flex items-start gap-3">
          <Link href="/doctor/profile/details" aria-label={p.name} className="relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
            <UserAvatar src={p.photoUrl} name={p.name} className="h-[88px] w-[88px] text-[30px] ring-4 ring-white shadow-md" />
            {showVerified && <span className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-dp-action text-white"><ShieldCheck className="h-4 w-4" aria-hidden /></span>}
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <Link href="/doctor/profile/details" className="min-w-0">
                <h2 className="break-words text-[26px] font-extrabold leading-8 text-dp-ink"><DrName name={p.name} /></h2>
                <p className="text-[18px] leading-6 text-dp-ink">{p.specialty || t('ref.notAdded')}</p>
              </Link>
              <Link href="/doctor/profile/edit" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-dp-primary/40 bg-white px-3.5 text-[14px] font-semibold text-dp-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
                <Pencil className="h-4 w-4" aria-hidden />{t('ref.editProfile')}
              </Link>
            </div>
            {showVerified && <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-dp-tint px-3 py-1 text-[14px] font-semibold text-dp-primary"><ShieldCheck className="h-4 w-4" aria-hidden />{t('ref.verifiedDoctor')}</span>}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3 text-[14px] text-dp-body">
          <span className="flex items-center gap-1.5"><Star className="h-5 w-5 fill-amber-400 text-amber-400" aria-hidden /><b className="text-dp-ink">{p.ratingCount > 0 && p.ratingAvg !== null ? p.ratingAvg.toFixed(1) : '—'}</b> {t('ref.reviewsCount', { count: p.ratingCount })}</span>
          <span aria-hidden className="h-5 w-px bg-dp-line" />
          <span className="flex items-center gap-1.5"><Eye className="h-5 w-5 text-dp-body" aria-hidden />{t('ref.profileViewsK', { views: compactNumber(p.views) })}</span>
        </div>
      </section>

      <section className={'flex items-center gap-3 rounded-2xl border p-4 ' + (live ? 'border-emerald-100 bg-gradient-to-r from-emerald-50 to-white' : 'border-dp-line bg-gradient-to-r from-dp-wash to-white')}>
        <span className={'flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ' + (live ? 'text-emerald-600' : 'text-dp-primary')}><ShieldCheck className="h-12 w-12" strokeWidth={1.6} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[15px] text-dp-ink"><span aria-hidden className={'h-2.5 w-2.5 rounded-full ' + (live ? 'bg-emerald-600' : 'bg-slate-400')} />{t('ref.statusLabel')}</p>
          <p className="text-[22px] font-extrabold leading-7 text-dp-ink">{t('ref.liveLead')} <span className={live ? 'text-emerald-600' : 'text-dp-primary'}>{word}</span></p>
          <p className="text-[14px] leading-5 text-dp-body">{sub}</p>
        </div>
        <span className={'shrink-0 rounded-full px-3 py-2 text-[14px] font-semibold ' + (live ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700')}>{live ? t('ref.active') : t('ref.notLive')}</span>
      </section>

      <section className={CARD + ' p-4'}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-[18px] font-bold text-dp-ink"><BarChart3 className="h-6 w-6 text-dp-primary" aria-hidden />{t('ref.completenessTitle')}</h2>
          <span className="text-[28px] font-extrabold tabular-nums text-dp-ink">{p.completeness}%</span>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-dp-tint" role="progressbar" aria-label={t('ref.completenessTitle')} aria-valuenow={p.completeness} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-500" style={{ width: p.completeness + '%' }} />
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-[14px] leading-5 text-dp-body">{t('ref.completenessSub')}</p>
          {p.completeness < 100 && <Link href="/doctor/profile/edit" className="inline-flex min-h-11 shrink-0 items-center gap-1 text-[15px] font-semibold text-dp-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">{t('ref.completeNow')} →</Link>}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="flex items-center gap-2 text-[20px] font-extrabold text-dp-ink"><UserRound className="h-6 w-6 fill-dp-primary text-dp-primary" aria-hidden />{t('ref.profInfo')}</h2>
        <div className={CARD + ' overflow-hidden'}>
          <Row Icon={Stethoscope} label={t('ref.speciality')} value={p.specialty || t('ref.notAdded')} href="/doctor/profile/edit" />
          <Row Icon={Languages} label={t('ref.languages')} value={p.languages.length ? p.languages.join(', ') : t('ref.notAdded')} href="/doctor/profile/edit" />
          <Row Icon={Wallet} label={t('ref.fee')} value={feeText} href="/doctor/chambers" />
          <Row Icon={Briefcase} label={t('ref.experience')} value={p.experienceYears > 0 ? t('ref.yearsPlus', { years: p.experienceYears }) : t('ref.notAdded')} href="/doctor/profile/edit" />
          <Row Icon={GraduationCap} label={t('ref.education')} value={degreeText} href="/doctor/profile/edit" last />
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-[20px] font-extrabold text-dp-ink"><Building2 className="h-6 w-6 text-dp-primary" aria-hidden />{t('ref.chambersTitle')} ({p.activeChambers})</h2>
          <Link href="/doctor/chambers" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-dp-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">{t('ref.manageAll')} →</Link>
        </div>
        {chamberRows.length > 0 ? (
          <div className={CARD + ' divide-y divide-dp-line'}>{chamberRows.map((c) => <ChamberRow key={c.id} chamber={c} variant="chevron" />)}</div>
        ) : (
          <div className="rounded-2xl border border-dashed border-dp-line bg-white p-4 text-center">
            <p className="text-[15px] font-semibold text-dp-ink">{t('ref.noChambers')}</p>
            <Link href="/doctor/chambers" className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-dp-action px-4 text-[14px] font-bold text-white">{t('ref.addChamber')}</Link>
          </div>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3">
        <Shortcut Icon={BarChart3} iconClass="text-dp-primary" title={t('ref.insights')} sub={t('ref.insightsSub')} />
        <Shortcut Icon={Star} iconClass="text-amber-400 [&_svg]:fill-amber-400" title={t('ref.reviews')} sub={t('ref.reviewsSub')} href={publicVisible ? publicHref : undefined} />
        <Shortcut Icon={MessageSquareText} iconClass="rounded-lg bg-emerald-500 text-white [&_svg]:h-6 [&_svg]:w-6" title={t('ref.qa')} sub={t('ref.qaSub')} />
        <Shortcut Icon={Settings} iconClass="text-dp-primary" title={t('ref.settings')} sub={t('ref.settingsSub')} />
      </section>
    </main>
  );
}
