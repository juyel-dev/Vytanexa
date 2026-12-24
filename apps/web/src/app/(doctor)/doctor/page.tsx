import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { TopBarSection } from '@/components/layout/TopBar';
import { PendingClaim } from '@/components/doctor-portal/PendingClaim';
import { PendingListing } from '@/components/doctor-portal/PendingListing';
import { DashboardHome } from '@/components/doctor-portal/DashboardHome';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getDoctorHomeStats, getMyDoctorHome, getMyWeeklySummary, getMyOpenClaim, getMyOpenListing } from '@/lib/queries/doctor-portal';
import { getLocalizer } from '@/lib/i18n';
import { profileCompleteness } from '@/lib/doctor-portal';
import { getT } from '@vytanexa/i18n/server';
import { BTN_PRIMARY } from '@/components/auth/ui';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: `${t('title')} | Vytanexa`, robots: { index: false, follow: false } };
}

/**
 * Doctor Home (`/doctor`). The doctor role is data, not a second login: a user is a doctor
 * when `doctor_accounts` links their account to a profile. Everyone else sees either their open
 * claim or an explanation of how to claim.
 */
export default async function DoctorDashboardPage() {
  const { getLocalizedField } = await getLocalizer();
  const supabase = await createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor');

  const t = await getT('doctorPortal');
  const home = await getMyDoctorHome(supabase);

  if (home) {
    const completeness = profileCompleteness({
      photo_url: home.photo_url,
      bio_translations: home.bio_translations,
      degree: home.degree,
      expertise_tags: home.expertise_tags,
      languages: home.languages,
      experience_years: home.experience_years,
      chamber_count: home.chamber_count,
    });

    const publicVisible = home.verification_status === 'verified' && !home.hidden_by_doctor;
    const [stats, summary] = await Promise.all([getDoctorHomeStats(supabase, home.doctor_id, publicVisible), getMyWeeklySummary(supabase)]);

    return (
      <DashboardHome
        stats={stats}
        summary={summary}
        name={getLocalizedField(home.name_translations) || t('title')}
        slug={home.slug}
        status={home.verification_status}
        hidden={home.hidden_by_doctor}
        registrationUnverified={home.registration_unverified}
        views={home.view_count}
        chambers={home.chamber_count}
        {...completeness}
      />
    );
  }

  const claim = await getMyOpenClaim(supabase, currentUser.authUser.id);
  if (claim) {
    return (
      <>
        <TopBarSection title={t('title')} backHref="/more" />
        <PendingClaim claimId={claim.id} doctorName={claim.doctorNames ? getLocalizedField(claim.doctorNames) : null} />
      </>
    );
  }

  const listing = await getMyOpenListing(supabase, currentUser.authUser.id);
  if (listing) {
    return (
      <>
        <TopBarSection title={t('title')} backHref="/more" />
        <PendingListing requestId={listing.id} name={listing.full_name} />
      </>
    );
  }

  return (
    <>
      <TopBarSection title={t('title')} backHref="/more" />
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 py-8">
        <h1 className="text-[20px] font-bold text-neutral-900">{t('notDoctor.title')}</h1>
        <p className="text-[14px] leading-6 text-neutral-600">{t('notDoctor.body')}</p>
        <Link href="/doctors" className={BTN_PRIMARY}>
          {t('notDoctor.browse')}
        </Link>
        <Link href="/doctor/request" className="text-center text-[14px] font-semibold text-brand-700 underline underline-offset-2">
          {t('notDoctor.notListed')}
        </Link>
      </div>
    </>
  );
}
