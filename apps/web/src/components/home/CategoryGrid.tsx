import Link from 'next/link';
import { SectionHeader } from './SectionHeader';
import { createPublicClient } from '@/lib/supabase/public';
import { getLocalizer } from '@/lib/i18n';
import { CategoryIcon } from '@/lib/category-icons';
import { getT } from '@vytanexa/i18n/server';
import { fetchVerifiedDoctorCounts } from '@/lib/queries/verified-doctor-counts';

/**
 * Category / Specialty Grid — VYTANEXA-BLUEPRINT.md § S04 SEC-05
 * Server Component: queries the live `categories` table (RLS: public
 * read, is_active=true, deleted_at IS NULL — DATABASE-SCHEMA.md § 2.6)
 * plus a per-category doctor count via Supabase's embedded-resource
 * count syntax. Admin controls visibility (`is_visible_home`) and
 * order (`display_order`) — "See all" opens the full /specialties directory (#203) — this section is empty-state-hidden
 * entirely if no categories exist yet, per the section's own design
 * intent (S04: "Empty-data sections auto-hide").
 */
export async function CategoryGrid() {
  const { getLocalizedField } = await getLocalizer();
  const supabase = createPublicClient();
  const t = await getT('home.categoryGrid');
  const tCommon = await getT('common');

  const { data: categories, error } = await supabase
    .from('categories')
    .select('id, slug, name_translations, icon_key')
    .eq('is_active', true)
    .eq('is_visible_home', true)
    .order('display_order', { ascending: true })
    .limit(9);

  if (error) {
    // Fail closed and quiet on the homepage — a broken section here
    // should never take down the whole page. Server-side error is
    // still logged for diagnosis.
    console.error('CategoryGrid query failed:', error.message);
    return null;
  }

  if (!categories || categories.length === 0) {
    return null;
  }

  // Same verified-doctor counting rule as the /specialties directory (shared helper).
  // A failed count query only hides the badges; it must not take the section down.
  let countByCategory = new Map<string, number>();
  try {
    countByCategory = await fetchVerifiedDoctorCounts(supabase);
  } catch (e) {
    console.error('CategoryGrid counts failed:', (e as Error).message);
  }

  return (
    <section className="px-4 py-3">
      <SectionHeader title={t('heading')} href="/specialties" seeAll={tCommon('seeAll')} className="" />

      <div className="grid grid-cols-3 gap-3">
        {categories.map((cat) => {
          const doctorCount = countByCategory.get(cat.id) ?? 0;

          return (
            <Link
              key={cat.id}
              href={`/doctors?specialty=${cat.slug}`}
              className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-white p-2 text-center shadow-sm transition-transform active:scale-95"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-xl text-brand-600">
                <CategoryIcon iconKey={cat.icon_key} />
              </span>
              <span className="line-clamp-2 font-bengali-body text-[13px] font-semibold text-neutral-800">
                {getLocalizedField(cat.name_translations)}
              </span>
              {doctorCount > 0 && (
                <span className="text-[11px] text-neutral-500">{t('doctorCount', { count: doctorCount })}</span>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
