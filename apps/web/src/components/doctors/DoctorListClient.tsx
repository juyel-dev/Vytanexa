'use client';

import { useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { SlidersHorizontal } from 'lucide-react';
import { DoctorCard, type DoctorCardData } from '@/components/shared/DoctorCard';
import { FilterSheet } from '@/components/doctors/FilterSheet';
import { DoctorPagination } from '@/components/doctors/DoctorPagination';
import { PAGE_SIZE } from '@/lib/doctor-list-constants';
import { withPageReset } from '@/lib/doctor-pagination';
import { useLocalizedField } from '@/lib/i18n-client';
import { useT } from '@vytanexa/i18n/client';
import type { Json } from '@vytanexa/database';

type Category = { id: string; slug: string; name_translations: Json };
type DoctorRow = DoctorCardData & { categories: { name_translations: Json; slug: string } | null };

/**
 * Doctor List Client — VYTANEXA-BLUEPRINT.md § S06. Hydrates on top of
 * the SSR-rendered first page (passed as `initialDoctors`/`initialCount`
 * from the Server Component page). Pagination is explicit and URL-based
 * (`?page=`, 1-based, 12 per page; #205): every page is a real link the
 * server renders, so refresh, sharing and back/forward all keep the page.
 */
export function DoctorListClient({
  initialDoctors,
  initialCount,
  page,
  loadError = false,
  categories,
}: {
  initialDoctors: DoctorRow[];
  initialCount: number;
  /** Current 1-based page, as resolved by the server. */
  page: number;
  loadError?: boolean;
  categories: Category[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const localize = useLocalizedField();
  const t = useT('doctor');
  const tCommon = useT('common');
  const SORT_OPTIONS: [string, string][] = [
    ['rating', t('sort.rating')],
    ['reviews', t('sort.reviews')],
    ['fee_asc', t('sort.feeAsc')],
    ['experience', t('sort.experience')],
  ];
  const doctors = initialDoctors;
  const count = initialCount;
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);

  const specialtySlugs = (searchParams.get('specialty') ?? '').split(',').filter(Boolean);
  // Chips are single-select, but links (e.g. symptom pages) can carry
  // several slugs. Highlight a chip only when it accurately describes
  // the list; with multiple slugs neither a chip nor "All" is lit.
  const activeSpecialty = specialtySlugs.length === 1 ? specialtySlugs[0] : undefined;
  const activeSort = searchParams.get('sort') ?? 'rating';

  const setSpecialtyChip = (slug: string | null) => {
    const params = withPageReset(searchParams);
    slug ? params.set('specialty', slug) : params.delete('specialty');
    router.push(`${pathname}?${params.toString()}`);
  };

  const setSort = (sort: string) => {
    const params = withPageReset(searchParams);
    params.set('sort', sort);
    router.push(`${pathname}?${params.toString()}`);
    setSortOpen(false);
  };

  return (
    <div>
      {/* Specialty chips */}
      <div className="sticky top-topbar z-sticky flex gap-2 overflow-x-auto border-b border-neutral-100 bg-white pl-4 pr-8 py-2.5 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-28px),transparent)]">
        <button
          onClick={() => setSpecialtyChip(null)}
          className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-3.5 text-[13px] ${
            specialtySlugs.length === 0 ? 'bg-brand-600 text-white' : 'bg-neutral-100 text-neutral-700'
          }`}
        >
          {t('filterAll')}
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setSpecialtyChip(c.slug)}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-3.5 text-[13px] ${
              activeSpecialty === c.slug
                ? 'bg-brand-600 text-white'
                : 'border border-neutral-200 text-neutral-700'
            }`}
          >
            {localize(c.name_translations)}
          </button>
        ))}
        <button
          onClick={() => setFilterOpen(true)}
          className="ml-1 flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-neutral-200 px-3.5 text-[13px] text-neutral-700"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" /> {t('filterLabel')}
        </button>
      </div>

      {/* Result count + sort */}
      <div className="relative flex items-center justify-between px-4 py-2.5 text-[13px]">
        <span className="text-neutral-600">{t('resultsCount', { count })}</span>
        <button onClick={() => setSortOpen((v) => !v)} className="-my-2 inline-flex min-h-11 items-center px-1 font-semibold text-brand-600">
          {t('sortByPrefix')}{SORT_OPTIONS.find(([v]) => v === activeSort)?.[1]} ▾
        </button>
        {sortOpen && (
          <div className="absolute right-4 top-11 z-dropdown w-56 rounded-md bg-white py-1 shadow-lg">
            {SORT_OPTIONS.map(([value, label]) => (
              <button
                key={value}
                onClick={() => setSort(value)}
                className={`block w-full px-4 py-2.5 text-left text-[13px] ${
                  activeSort === value ? 'font-semibold text-brand-600' : 'text-neutral-700'
                }`}
              >
                {activeSort === value && '✓ '}
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results */}
      {doctors.length === 0 && loadError ? (
        <div className="px-6 py-12 text-center">
          <p className="text-[15px] font-semibold text-neutral-700">{tCommon('error')}</p>
          <button
            onClick={() => router.refresh()}
            className="mt-4 h-11 rounded-md bg-brand-600 px-6 text-[14px] font-semibold text-white"
          >
            {tCommon('retry')}
          </button>
        </div>
      ) : doctors.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-[15px] font-semibold text-neutral-700">
            {t('noResultsTitle')}
          </p>
          <p className="mt-2 text-[13px] text-neutral-500">
            {t('noResultsHint')}
          </p>
        </div>
      ) : (
        <>
          {doctors.map((doctor) => (
            <DoctorCard key={doctor.id} doctor={doctor} />
          ))}
          <DoctorPagination
            page={page}
            count={count}
            pageSize={PAGE_SIZE}
            pathname={pathname}
            params={new URLSearchParams(searchParams.toString())}
          />
        </>
      )}

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        categories={categories}
        currentParams={new URLSearchParams(searchParams.toString())}
      />
    </div>
  );
}
