'use client';

import Link from 'next/link';
import { useState } from 'react';
import { BadgeCheck, BarChart3, Briefcase, Building2, CheckCircle2, ChevronRight, GraduationCap, Languages, MessageCircle, Pencil, Settings, Star, Stethoscope, Wallet, BookOpen, type LucideIcon } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { BackToUserModeButton } from '@/components/doctor-portal/BackToUserModeButton';
import type { DoctorOverview } from '@/lib/queries/doctor-overview';
import { CARD, ChamberCard, OverviewHeader, ShareButton, StatTriplet, StatusPill, VerifiedBadgeOnAvatar, feeSummary, rupees } from '@/components/doctor-portal/overview-ui';

type Props = DoctorOverview & { name: string };
type ShortcutKey = 'insights' | 'reviews' | 'community' | 'settings';

function InfoRow({ Icon, label, value, last = false }: { Icon: LucideIcon; label: string; value: string; last?: boolean }) {
  return (
    <div className={'flex min-h-[52px] items-center gap-3 px-3 py-2.5 ' + (last ? '' : 'border-b border-dp-line')}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-dp-tint text-dp-primary">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className="w-[38%] shrink-0 text-[12px] font-medium text-dp-muted">{label}</span>
      <span className="min-w-0 flex-1 break-words text-right text-[12px] font-semibold text-dp-ink">{value}</span>
    </div>
  );
}

function ShortcutCard({
  Icon, title, hint, href, comingSoon, disabled, comingSoonLabel, unavailableLabel,
}: {
  Icon: LucideIcon; title: string; hint: string; href?: string;
  comingSoon?: boolean; disabled?: boolean; comingSoonLabel: string; unavailableLabel: string;
}) {
  const content = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-dp-tint text-dp-primary">
        <Icon className="h-5 w-5" strokeWidth={2} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-bold text-dp-ink">{title}</span>
        <span className="mt-0.5 block text-[12px] leading-4 text-slate-700">{hint}</span>
      </span>
      {comingSoon || disabled ? (
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-700">
          {comingSoon ? comingSoonLabel : unavailableLabel}
        </span>
      ) : <ChevronRight className="h-4 w-4 shrink-0 text-dp-primary" aria-hidden />}
    </>
  );

  if (href && !comingSoon && !disabled) {
    return <Link href={href} className="flex min-h-[82px] items-center gap-2.5 rounded-2xl border border-dp-line bg-white p-3 shadow-[0_2px_8px_rgba(29,78,216,0.04)] transition-colors hover:bg-dp-wash active:bg-dp-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">{content}</Link>;
  }
  return <div aria-disabled="true" className="flex min-h-[82px] items-center gap-2.5 rounded-2xl border border-dp-line bg-white p-3 opacity-75">{content}</div>;
}

function EditHeader({ Icon, title, editLabel }: { Icon?: LucideIcon; title: string; editLabel: string }) {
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

export function DoctorProfileOverview(p: Props) {
  const t = useT('doctorPortal');
  const [expandedBio, setExpandedBio] = useState(false);
  const publicVisible = p.status === 'verified' && !p.hidden;
  const showVerified = p.status === 'verified' && !p.registrationUnverified;
  const statusLabel = p.status === 'verified'
    ? p.registrationUnverified ? t('profile.registrationReview') : t('profile.verified')
    : p.status === 'pending' ? t('profile.pending')
      : p.status === 'rejected' ? t('profile.rejected') : t('profile.suspended');
  const statusDescription = p.hidden ? t('profile.hiddenDescription')
    : p.status === 'verified' ? t('profile.liveDescription')
      : p.status === 'pending' ? t('profile.pendingDescription')
        : p.status === 'rejected' ? t('profile.rejectedDescription') : t('profile.suspendedDescription');

  const activeRows = p.chambers.filter((c) => c.is_active);
  const chamberCards = (activeRows.length ? activeRows : p.chambers).slice(0, 2);
  const fee = feeSummary(p.chambers);
  const feeLabel = !fee ? t('profile.notAdded') : fee.min === fee.max ? rupees(fee.min) + ' ' + t('profile.perConsultation') : rupees(fee.min) + ' – ' + rupees(fee.max);
  const degreeLabel = p.degrees.length ? p.degrees.join(', ') : t('profile.notAdded');
  const publicHref = '/doctors/' + encodeURIComponent(p.slug);

  const shortcuts: Array<{ key: ShortcutKey; Icon: LucideIcon; href?: string; comingSoon?: boolean; disabled?: boolean }> = [
    { key: 'insights', Icon: BarChart3, comingSoon: true },
    { key: 'reviews', Icon: Star, href: publicVisible ? publicHref : undefined, disabled: !publicVisible },
    { key: 'community', Icon: MessageCircle, comingSoon: true },
    { key: 'settings', Icon: Settings, comingSoon: true },
  ];
  const shortcutCopy: Record<ShortcutKey, { title: string; hint: string }> = {
    insights: { title: t('profile.insights'), hint: t('profile.insightsHint') },
    reviews: { title: t('profile.reviews'), hint: t('profile.reviewsHint') },
    community: { title: t('profile.community'), hint: t('profile.communityHint') },
    settings: { title: t('profile.settings'), hint: t('profile.settingsHint') },
  };

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 pb-5 pt-2">
      <OverviewHeader photoUrl={p.photoUrl} name={p.name} extra={<ShareButton slug={p.slug} name={p.name} enabled={publicVisible} />} />

      <section>
        <h1 className="text-[27px] font-extrabold tracking-tight text-dp-ink">{t('profile.myProfile')}</h1>
        <p className="mt-0.5 text-[14px] text-dp-body">{t('profile.subtitle')}</p>
      </section>

      <section className="rounded-3xl border border-dp-line bg-gradient-to-br from-dp-wash via-white to-dp-tint p-4 shadow-[0_4px_18px_rgba(37,99,235,0.07)]">
        <div className="flex items-start gap-3">
          <div className="relative shrink-0">
            <UserAvatar src={p.photoUrl} name={p.name} className="h-[86px] w-[86px] text-[28px] ring-4 ring-white shadow-md" />
            <VerifiedBadgeOnAvatar show={showVerified} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-[20px] font-extrabold leading-tight text-dp-ink">{p.name}</h2>
            <p className="mt-1 text-[14px] font-medium text-dp-body">{p.specialty || t('profile.notAdded')}</p>
            {p.degrees.length > 0 && <p className="mt-1.5 flex items-start gap-1.5 text-[13px] leading-5 text-dp-body"><GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-dp-primary" aria-hidden /><span>{p.degrees.join(', ')}</span></p>}
            {p.experienceYears > 0 && <p className="mt-0.5 flex items-start gap-1.5 text-[13px] leading-5 text-dp-body"><Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-dp-primary" aria-hidden /><span>{t('profile.experience', { years: p.experienceYears })}</span></p>}
            <div className="mt-2"><StatusPill status={p.status} label={statusLabel} /></div>
          </div>
          <Link href="/doctor/profile/edit" aria-label={t('profile.edit')} className="flex h-11 shrink-0 items-center gap-1 rounded-xl border border-dp-line bg-white/90 px-3 text-[12px] font-bold text-dp-primary shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary">
            <Pencil className="h-3.5 w-3.5" aria-hidden />{t('profile.editShort')}
          </Link>
        </div>
        <div className="mt-4">
          <StatTriplet views={p.views} ratingAvg={p.ratingAvg} ratingCount={p.ratingCount} patientRequests={p.patientRequests} />
        </div>
        <div className="mt-3">
          {publicVisible ? (
            <Link href={publicHref} className="flex min-h-11 items-center justify-center rounded-xl bg-dp-action px-3 text-center text-[13px] font-bold text-white shadow-sm active:bg-dp-action-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dp-primary focus-visible:ring-offset-2">{t('profile.viewPublic')}</Link>
          ) : (
            <p className="rounded-xl bg-slate-100 px-3 py-2.5 text-center text-[12px] font-medium leading-4 text-slate-700">{t('profile.publicUnavailable')}</p>
          )}
        </div>
      </section>

      <section className={'flex items-center gap-3 rounded-2xl border p-4 ' + (publicVisible ? 'border-emerald-100 bg-gradient-to-r from-life-50 to-white' : 'border-dp-line bg-gradient-to-r from-dp-wash to-white')}>
        <span className={'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ' + (publicVisible ? 'bg-emerald-100 text-emerald-700' : 'bg-dp-tint text-dp-primary')}>
          {publicVisible ? <CheckCircle2 className="h-7 w-7" aria-hidden /> : <BadgeCheck className="h-7 w-7" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-dp-body">{t('profile.statusTitle')}</p>
          <p className="mt-0.5 text-[17px] font-extrabold text-dp-ink">{publicVisible ? t('profile.live') : p.hidden ? t('profile.hiddenTitle') : statusLabel}</p>
          <p className="mt-1 text-[12px] leading-4 text-dp-muted">{statusDescription}</p>
        </div>
        <span className={'shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold ' + (publicVisible ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700')}>{publicVisible ? t('profile.active') : t('profile.notLive')}</span>
      </section>

      <section className={CARD + ' p-4'}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-dp-tint text-dp-primary"><BarChart3 className="h-5 w-5" aria-hidden /></span>
            <h2 className="text-[15px] font-extrabold text-dp-ink">{t('profile.completenessTitle')}</h2>
          </div>
          <span className="text-[24px] font-extrabold tabular-nums text-dp-ink">{p.completeness}%</span>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-dp-tint" role="progressbar" aria-label={t('profile.completenessTitle')} aria-valuenow={p.completeness} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400" style={{ width: p.completeness + '%' }} />
        </div>
        {p.completeness >= 100 ? (
          <p role="status" className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-[13px] font-semibold text-emerald-900"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden />{t('home.completeTitle')}. {t('home.completeBody')}</p>
        ) : null}
        <div className="mt-2 flex items-center justify-between gap-3">
          {p.completeness < 100 && <p className="text-[12px] leading-4 text-dp-muted">{t('profile.completenessHint')}</p>}
          {p.completeness < 100 && <Link href="/doctor/profile/edit" className="inline-flex min-h-11 shrink-0 items-center text-[13px] font-bold text-dp-action">{t('profile.completeNow')} →</Link>}
        </div>
      </section>

      <section className="flex items-center gap-3 rounded-2xl border border-dp-line bg-gradient-to-r from-dp-wash via-white to-dp-wash p-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-dp-tint text-dp-primary"><BarChart3 className="h-6 w-6" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-extrabold text-dp-ink">{t('profile.performanceTitle')}</h2>
          <p className="mt-0.5 text-[12px] leading-4 text-dp-muted">{t('profile.performanceHint')}</p>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700">{t('profile.comingSoon')}</span>
      </section>

      <section className="space-y-2">
        <EditHeader title={t('profile.about')} editLabel={t('profile.editShort')} />
        {p.bio ? (
          <div>
            <p className={'whitespace-pre-line text-[14px] leading-6 text-dp-body ' + (expandedBio ? '' : 'line-clamp-3')}>{p.bio}</p>
            {p.bio.length > 140 && <button type="button" onClick={() => setExpandedBio((v) => !v)} aria-expanded={expandedBio} className="min-h-11 text-[13px] font-bold text-dp-action">{expandedBio ? t('profile.readLess') : t('profile.readMore')}</button>}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-dp-line bg-dp-wash p-3 text-[13px] text-dp-muted">{t('profile.noBio')}</p>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-dp-tint text-dp-primary"><BookOpen className="h-4 w-4" aria-hidden /></span>
          <h2 className="text-[17px] font-extrabold text-dp-ink">{t('profile.professionalInfo')}</h2>
        </div>
        <div className="overflow-hidden rounded-2xl border border-dp-line bg-white">
          <InfoRow Icon={Stethoscope} label={t('profile.specialty')} value={p.specialty || t('profile.notAdded')} />
          <InfoRow Icon={GraduationCap} label={t('profile.qualifications')} value={degreeLabel} />
          <InfoRow Icon={Briefcase} label={t('profile.experienceLabel')} value={p.experienceYears > 0 ? t('profile.experience', { years: p.experienceYears }) : t('profile.notAdded')} />
          <InfoRow Icon={Wallet} label={t('profile.consultationFee')} value={feeLabel} last />
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Building2 className="h-5 w-5 text-dp-primary" aria-hidden /><h2 className="text-[17px] font-extrabold text-dp-ink">{t('profile.myChambers')} ({p.activeChambers})</h2></div>
          <Link href="/doctor/chambers" className="inline-flex min-h-11 shrink-0 items-center text-[13px] font-bold text-dp-action">{t('profile.manageAll')} →</Link>
        </div>
        {chamberCards.length > 0 ? (
          <div className="space-y-2.5">{chamberCards.map((c) => <ChamberCard key={c.id} chamber={c} callable />)}</div>
        ) : (
          <div className="rounded-2xl border border-dashed border-dp-line bg-white p-4 text-center">
            <Building2 className="mx-auto h-8 w-8 text-dp-primary/60" aria-hidden />
            <p className="mt-2 text-[14px] font-semibold text-dp-ink">{t('profile.noChambers')}</p>
            <Link href="/doctor/chambers" className="mt-2 inline-flex min-h-11 items-center justify-center rounded-xl bg-dp-action px-4 text-[13px] font-bold text-white">{t('profile.addChamber')}</Link>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <EditHeader Icon={Languages} title={t('profile.languages')} editLabel={t('profile.editShort')} />
        {p.languages.length > 0 ? (
          <ul className="flex flex-wrap gap-2">{p.languages.map((l) => <li key={l} className="rounded-full border border-dp-line bg-dp-wash px-3.5 py-2 text-[13px] font-semibold text-dp-ink">{l}</li>)}</ul>
        ) : <p className="text-[13px] text-dp-muted">{t('profile.notAdded')}</p>}
      </section>

      <section className="space-y-2">
        <h2 className="text-[17px] font-extrabold text-dp-ink">{t('profile.tools')}</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {shortcuts.map((item) => (
            <ShortcutCard key={item.key} Icon={item.Icon} title={shortcutCopy[item.key].title} hint={shortcutCopy[item.key].hint} href={item.href} comingSoon={item.comingSoon} disabled={item.disabled} comingSoonLabel={t('profile.comingSoon')} unavailableLabel={t('profile.unavailable')} />
          ))}
        </div>
      </section>

      <div className={CARD + ' p-4'}><BackToUserModeButton /></div>
    </main>
  );
}
