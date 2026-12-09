/** Pure helpers for the /doctors numbered pagination (#205). URL pages are 1-based. */

export const MAX_PAGE = 1000;

/** Raw `?page=` value -> 1-based page. Anything that is not a plain positive integer means page 1. */
export function parsePageParam(raw: string | string[] | null | undefined): number {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v || !/^\d{1,4}$/.test(v)) return 1;
  const n = Number(v);
  return n >= 1 && n <= MAX_PAGE ? n : 1;
}

export const totalPagesFor = (count: number, pageSize: number): number =>
  count > 0 ? Math.ceil(count / pageSize) : 0;

/** True when a 1-based page lies beyond the last page of a non-empty result. */
export const isOutOfRange = (page: number, total: number): boolean => total > 0 && page > total;

/**
 * Compact page list: first, last, and a window around the current page, with `null` for gaps.
 * e.g. current 6 of 12 -> [1, null, 5, 6, 7, null, 12]
 */
export function pageWindow(current: number, total: number, around = 1): (number | null)[] {
  if (total <= 0) return [];
  const keep = new Set<number>([1, total]);
  for (let p = current - around; p <= current + around; p++) if (p >= 1 && p <= total) keep.add(p);
  const sorted = [...keep].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1]! > 1) out.push(sorted[i - 1]! + 1 === p - 1 ? p - 1 : null);
    out.push(p);
  });
  return out;
}

/** Href for a page, keeping every other query parameter. Page 1 has no `page` param. */
export function pageHref(pathname: string, params: URLSearchParams, page: number): string {
  const next = new URLSearchParams(params.toString());
  page <= 1 ? next.delete('page') : next.set('page', String(page));
  const qs = next.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

/** Any change of the result set (specialty, sort, filters) must drop the page. */
export function withPageReset(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params.toString());
  next.delete('page');
  return next;
}
