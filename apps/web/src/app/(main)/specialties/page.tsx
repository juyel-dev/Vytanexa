import { TopBarSection } from '@/components/layout/TopBar';
import { SpecialtyDirectoryClient } from '@/components/specialties/SpecialtyDirectoryClient';
import { createPublicClient } from '@/lib/supabase/public';
import { fetchVerifiedDoctorCounts } from '@/lib/queries/verified-doctor-counts';
import { getT } from '@vytanexa/i18n/server';

export const revalidate = 300;

/**
 * All Specialties — #203. Lists every active, non-deleted category in
 * display_order (RLS already hides inactive/deleted rows); `is_visible_home`
 * only controls the homepage grid and is deliberately not used here. Counts use
 * the same verified-doctor rule as the homepage grid and the doctor list.
 */
export default async function SpecialtiesPage() {
  const supabase = createPublicClient();
  const t = await getT('specialties');

  const { data: categories, error } = await supabase
    .from('categories')
    .select('id, slug, name_translations, icon_key')
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('display_order', { ascending: true });

  let counts: Record<string, number> = {};
  if (!error) {
    try {
      counts = Object.fromEntries(await fetchVerifiedDoctorCounts(supabase));
    } catch (e) {
      // Counts are secondary: show the directory with zero-state labels rather than failing the page.
      console.error('specialties counts failed:', (e as Error).message);
    }
  } else {
    console.error('specialties query failed:', error.message);
  }

  return (
    <>
      <TopBarSection title={t('pageTitle')} />
      <SpecialtyDirectoryClient specialties={categories ?? []} counts={counts} loadError={Boolean(error)} />
    </>
  );
}
