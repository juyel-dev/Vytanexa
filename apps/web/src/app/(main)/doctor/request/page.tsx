import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { TopBarSection } from '@/components/layout/TopBar';
import { ListingForm } from '@/components/doctor-portal/ListingForm';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getMyDoctorHome, getMyOpenClaim, getMyOpenListing } from '@/lib/queries/doctor-portal';
import { getT } from '@vytanexa/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT('doctorPortal');
  return { title: `${t('listing.title')} | Vytanexa`, robots: { index: false, follow: false } };
}

export default async function DoctorListingRequestPage() {
  const t = await getT('doctorPortal');
  const supabase = await createClient();
  const currentUser = await getCurrentUser(supabase);
  if (!currentUser) redirect('/auth/login?returnUrl=%2Fdoctor%2Frequest');

  // Already a doctor, or something is open: the dashboard shows the right state.
  const uid = currentUser.authUser.id;
  const [home, claim, listing] = await Promise.all([
    getMyDoctorHome(supabase),
    getMyOpenClaim(supabase, uid),
    getMyOpenListing(supabase, uid),
  ]);
  if (home) redirect('/doctor-mode');
  if (claim || listing) redirect('/doctor');

  return (
    <>
      <TopBarSection title={t('listing.title')} backHref="/doctor" />
      <ListingForm />
    </>
  );
}
