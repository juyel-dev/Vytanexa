import { Suspense } from 'react';
import { TopBarSection } from '@/components/layout/TopBar';
import { DoctorListClient } from '@/components/doctors/DoctorListClient';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { PAGE_SIZE, queryDoctorList } from '@/lib/queries/doctor-list';
import { isOutOfRange, pageHref, parsePageParam, totalPagesFor } from '@/lib/doctor-pagination';
import { getT } from '@vytanexa/i18n/server';

/**
 * Doctor List Page — VYTANEXA-BLUEPRINT.md § S06. SSR renders the page
 * selected by `?page=` (1-based, 12 doctors per page; #205) with no client
 * JS needed for first paint; DoctorListClient handles filter/sort navigation
 * and the numbered pagination links.
 */
export default async function DoctorsPage(
  props: {
    searchParams: Promise<{ [key: string]: string | undefined }>;
  }
) {
  const searchParams = await props.searchParams;
  const supabase = await createClient();
  const page = parsePageParam(searchParams.page);

  const listParams = {
    specialty: searchParams.specialty,
    feeMin: searchParams.feeMin ? Number(searchParams.feeMin) : undefined,
    feeMax: searchParams.feeMax ? Number(searchParams.feeMax) : undefined,
    rating: searchParams.rating,
    languages: searchParams.languages,
    today: searchParams.today === '1',
    sort: searchParams.sort as never,
  };

  let [{ data: doctors, count, error }, { data: categories }, t] = await Promise.all([
    queryDoctorList(supabase, { ...listParams, page: page - 1 }),
    supabase
      .from('categories')
      .select('id, slug, name_translations')
      .eq('is_active', true)
      .order('display_order', { ascending: true }),
    getT('doctor'),
  ]);

  // A page beyond the end (stale link, or the result set shrank): PostgREST answers an
  // out-of-range offset with an error/empty page, so ask page 1 for the real count and
  // send the visitor to the last valid page instead of showing a confusing empty state.
  if (page > 1 && (error || doctors.length === 0)) {
    const first = await queryDoctorList(supabase, { ...listParams, page: 0 });
    if (!first.error) {
      const total = totalPagesFor(first.count, PAGE_SIZE);
      if (total === 0 || isOutOfRange(page, total)) {
        const sp = new URLSearchParams();
        for (const [k, v] of Object.entries(searchParams)) if (v !== undefined && k !== 'page') sp.set(k, v);
        redirect(pageHref('/doctors', sp, Math.max(1, total)));
      }
    }
  }

  if (error) console.error('doctors SSR query failed:', error.message);

  return (
    <>
      <TopBarSection title={t('findTitle')} />
      <Suspense fallback={null}>
        <DoctorListClient
          initialDoctors={doctors}
          initialCount={count}
          page={page}
          loadError={Boolean(error)}
          categories={categories ?? []}
        />
      </Suspense>
    </>
  );
}
