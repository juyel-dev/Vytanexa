'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { pageHref, pageWindow, totalPagesFor } from '@/lib/doctor-pagination';

const BASE =
  'flex h-11 min-w-11 items-center justify-center rounded-md px-3 text-[14px] font-semibold';

/**
 * Previous / numbered / Next links for /doctors (#205). Plain links, so they work
 * without client JS, keep every other query parameter, and give the browser real history.
 */
export function DoctorPagination({
  page,
  count,
  pageSize,
  pathname,
  params,
}: {
  page: number;
  count: number;
  pageSize: number;
  pathname: string;
  params: URLSearchParams;
}) {
  const t = useT('doctor');
  const total = totalPagesFor(count, pageSize);
  if (total <= 1) return null;

  const href = (p: number) => pageHref(pathname, params, p);
  const disabled = `${BASE} cursor-not-allowed border border-neutral-100 text-neutral-300`;
  const idle = `${BASE} border border-neutral-200 text-neutral-700`;

  return (
    <nav aria-label={t('pagination.navLabel')} className="px-4 py-6">
      <p className="mb-3 text-center text-[13px] text-neutral-500" aria-live="polite">
        {t('pagination.pageOf', { page, total })}
      </p>
      <ul className="flex flex-wrap items-center justify-center gap-2">
        <li>
          {page > 1 ? (
            <Link href={href(page - 1)} rel="prev" aria-label={t('pagination.prevAria')} className={idle}>
              <ChevronLeft className="h-4 w-4" aria-hidden /> {t('pagination.prev')}
            </Link>
          ) : (
            <span aria-disabled="true" className={disabled}>
              <ChevronLeft className="h-4 w-4" aria-hidden /> {t('pagination.prev')}
            </span>
          )}
        </li>
        {pageWindow(page, total).map((p, i) =>
          p === null ? (
            <li key={`gap-${i}`} aria-hidden className="px-1 text-neutral-400">…</li>
          ) : (
            <li key={p}>
              {p === page ? (
                <span aria-current="page" aria-label={t('pagination.currentAria', { page: p })} className={`${BASE} bg-brand-600 text-white`}>
                  {p}
                </span>
              ) : (
                <Link href={href(p)} aria-label={t('pagination.pageAria', { page: p })} className={idle}>
                  {p}
                </Link>
              )}
            </li>
          )
        )}
        <li>
          {page < total ? (
            <Link href={href(page + 1)} rel="next" aria-label={t('pagination.nextAria')} className={idle}>
              {t('pagination.next')} <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : (
            <span aria-disabled="true" className={disabled}>
              {t('pagination.next')} <ChevronRight className="h-4 w-4" aria-hidden />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}
