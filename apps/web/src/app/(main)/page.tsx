import { TopBarHome } from '@/components/layout/TopBar';
import { HomeHero } from '@/components/home/HomeHero';
import { Footer } from '@/components/layout/Footer';
import { NativeAd } from '@/components/home/NativeAd';
import { Fragment, Suspense } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/current-user';
import { getMyDoctorHome } from '@/lib/queries/doctor-portal';
import { ACTIVE_MODE_COOKIE, shouldDefaultToDoctorMode } from '@/lib/doctor-mode';
import { getPublicAppSettings } from '@/lib/app-settings';
import {
  SECTION_COMPONENTS,
  resolveHomepageSections,
  type HomepageSectionConfig,
} from '@/lib/homepage-sections';

// Caching/perf: the page stays dynamic (locale + auth live in cookies),
// but every public read goes through lib/supabase/public.ts (Next Data
// Cache, 5 min) and app_settings is read once per request via
// getPublicAppSettings(). Each section streams in its own <Suspense>
// so the shell paints without waiting for the slowest query.

export default async function Home() {
  const supabase = createClient();
  const [settings, currentUser] = await Promise.all([
    getPublicAppSettings(),
    getCurrentUser(supabase),
  ]);
  const doctorHome = currentUser ? await getMyDoctorHome(supabase).catch(() => null) : null;
  const selectedMode = cookies().get(ACTIVE_MODE_COOKIE)?.value ?? null;

  if (shouldDefaultToDoctorMode(Boolean(doctorHome), currentUser?.authUser.id ?? '', selectedMode)) {
    redirect('/doctor-mode');
  }

  const storedSections = (
    settings?.homepage_settings as { sections?: HomepageSectionConfig[] } | null
  )?.sections;
  const sections = resolveHomepageSections(storedSections);

  return (
    <>
      <TopBarHome isDoctor={Boolean(doctorHome)} />
      <main>
        <HomeHero />

        {sections.map((section) => {
          const SectionComponent = SECTION_COMPONENTS[section.id]!;
          return (
            <Fragment key={section.id}>
              <Suspense fallback={<div className="h-24 animate-pulse bg-neutral-50" aria-hidden />}>
                <SectionComponent />
              </Suspense>
              {/* Native Ad interspersed after "popular_docs" per S04's
                  wireframe (SEC-06 → SEC-07) — not an admin-toggleable
                  section itself, matches the spec's "between content"
                  placement rather than the drag-drop-orderable list. */}
              {section.id === 'popular_docs' && (
                <Suspense fallback={null}>
                  <NativeAd />
                </Suspense>
              )}
            </Fragment>
          );
        })}

      </main>
      <Footer />
    </>
  );
}
