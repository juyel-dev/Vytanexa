import { MainChrome } from '@/components/layout/MainChrome';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getIsDoctor } from '@/lib/queries/doctor-portal';
import { ACTIVE_MODE_COOKIE, shouldDefaultToDoctorMode } from '@/lib/doctor-mode';
import { DoctorAccessProvider } from '@/components/doctor-portal/DoctorAccessProvider';
import { FirstRunGate } from '@/components/layout/FirstRunGate';
import { LogoProvider } from '@/components/layout/LogoContext';
import { getPublicAppSettings } from '@/lib/app-settings';
import { EmergencyFABLazy } from '@/components/layout/EmergencyFABLazy';


/**
 * (main) route group layout — VYTANEXA-BLUEPRINT.md § S02 § 3.1
 * Wraps every screen that has the bottom nav + top bar chrome: Home,
 * Search, Doctors, Hospitals, Symptoms, Community, More, etc.
 * TopBar is intentionally NOT injected here — its variant differs per
 * page (S02 § 2.2), so each page renders its own. BottomNav itself is
 * pathname-conditional (see MainChrome) — hidden on detail pages per
 * S07's sticky-bottom-action-bar requirement.
 */
export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const [settings, currentUser] = await Promise.all([
    getPublicAppSettings(),
    getCurrentUser(supabase),
  ]);
  const isDoctor = currentUser ? await getIsDoctor(supabase) : false;
  const selectedMode = (await cookies()).get(ACTIVE_MODE_COOKIE)?.value ?? null;
  const pathname = (await headers()).get('x-vytanexa-pathname');

  if (shouldDefaultToDoctorMode(isDoctor, currentUser?.authUser.id ?? '', selectedMode, pathname)) {
    redirect('/doctor-mode');
  }

  const logoUrl = settings?.logo_url ?? null;

  return (
    <DoctorAccessProvider isDoctor={isDoctor}>
      <LogoProvider logoUrl={logoUrl}>
        <FirstRunGate />
        <MainChrome>{children}</MainChrome>
        <EmergencyFABLazy />
      </LogoProvider>
    </DoctorAccessProvider>
  );
}
