'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { CategoryIcon } from '@/lib/category-icons';
import { useLocalizedField } from '@/lib/i18n-client';
import { filterByName, type SpecialtyRow } from '@/lib/specialties';

/**
 * All-specialties directory (#203). The server page supplies every active,
 * non-deleted category (in display_order) plus verified-doctor counts; this
 * component only filters by localized name and links to the existing
 * /doctors?specialty=<slug> list.
 */
export function SpecialtyDirectoryClient({
  specialties,
  counts,
  loadError = false,
}: {
  specialties: SpecialtyRow[];
  counts: Record<string, number>;
  loadError?: boolean;
}) {
  const t = useT('specialties');
  const router = useRouter();
  const localize = useLocalizedField();
  const [query, setQuery] = useState('');

  // Localized name is resolved here (client) so it follows the current locale.
  const items = useMemo(
    () => specialties.map((s) => ({ ...s, name: localize(s.name_translations as never) })),
    [specialties, localize]
  );
  const visible = useMemo(() => filterByName(items, query), [items, query]);
  const searching = query.trim().length > 0;

  if (loadError) {
    return (
      <div role="alert" className="mx-4 mt-8 rounded-lg border border-neutral-200 bg-white p-6 text-center">
        <p className="font-bengali-display text-base font-semibold text-neutral-900">{t('errorTitle')}</p>
        <p className="mt-1 text-sm text-neutral-500">{t('errorBody')}</p>
        <button
          type="button"
          onClick={() => router.refresh()}
          className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          {/* Reuses the shared "Try again" label */}
          <RetryLabel />
        </button>
      </div>
    );
  }

  if (specialties.length === 0) {
    return (
      <div className="mx-4 mt-8 rounded-lg border border-neutral-200 bg-white p-6 text-center">
        <p className="font-bengali-display text-base font-semibold text-neutral-900">{t('emptyTitle')}</p>
        <p className="mt-1 text-sm text-neutral-500">{t('emptyBody')}</p>
      </div>
    );
  }

  return (
    <div className="px-4 pb-6 pt-3">
      <div className="relative">
        <label htmlFor="specialty-search" className="sr-only">
          {t('searchLabel')}
        </label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" aria-hidden />
        <input
          id="specialty-search"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('searchPlaceholder')}
          className="h-12 w-full rounded-lg border border-neutral-200 bg-white pl-10 pr-12 text-[15px] text-neutral-900 placeholder:text-neutral-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600"
        />
        {searching && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label={t('clearSearch')}
            className="absolute right-0 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center text-neutral-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        )}
      </div>

      <p className="mt-3 text-[13px] text-neutral-500" role="status" aria-live="polite">
        {t('resultsCount', { count: visible.length })}
      </p>

      {visible.length === 0 ? (
        <div className="mt-6 rounded-lg border border-neutral-200 bg-white p-6 text-center">
          <p className="font-bengali-display text-base font-semibold text-neutral-900">{t('noMatchTitle', { query: query.trim() })}</p>
          <p className="mt-1 text-sm text-neutral-500">{t('noMatchBody')}</p>
        </div>
      ) : (
        <ul className="mt-3 grid grid-cols-3 gap-3">
          {visible.map((s) => {
            const count = counts[s.id] ?? 0;
            return (
              <li key={s.id} className="min-w-0">
                <Link
                  href={`/doctors?specialty=${encodeURIComponent(s.slug)}`}
                  className="flex h-full min-h-[132px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-white p-2 text-center shadow-sm transition-transform active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-xl text-brand-600">
                    <CategoryIcon iconKey={s.icon_key} />
                  </span>
                  <span className="line-clamp-2 max-w-full font-bengali-body text-[13px] font-semibold leading-tight text-neutral-800 [overflow-wrap:anywhere]">{s.name}</span>
                  <span className={`text-[12px] ${count > 0 ? 'text-neutral-600' : 'text-neutral-400'}`}>
                    {count > 0 ? t('doctorCount', { count }) : t('noDoctors')}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function RetryLabel() {
  const tCommon = useT('common');
  return <>{tCommon('retry')}</>;
}
