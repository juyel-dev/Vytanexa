import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doctorOrder, type OrderKey } from './doctor-sort.ts';
import { PAGE_SIZE } from './doctor-list-constants.ts';
import { isOutOfRange, pageHref, pageWindow, parsePageParam, totalPagesFor, withPageReset } from './doctor-pagination.ts';

type Doc = { id: string; rating_avg: number | null; rating_count: number; experience_years: number; consultation_fee_min: number | null; is_featured?: boolean; featured_priority?: number };

/** In-memory ORDER BY following Postgres semantics (nulls last on ASC by default, first on DESC unless overridden). */
function sortDocs(docs: Doc[], keys: OrderKey[]): Doc[] {
  const cmp = (a: Doc, b: Doc) => {
    for (const k of keys) {
      const av = (a as Record<string, unknown>)[k.column] as number | string | null;
      const bv = (b as Record<string, unknown>)[k.column] as number | string | null;
      if (av === bv) continue;
      const nullsFirst = k.nullsFirst ?? !k.ascending;
      if (av === null) return nullsFirst ? -1 : 1;
      if (bv === null) return nullsFirst ? 1 : -1;
      return (av < bv ? -1 : 1) * (k.ascending ? 1 : -1);
    }
    return 0;
  };
  return [...docs].sort(cmp);
}

const d = (id: string, o: Partial<Doc> = {}): Doc => ({ id, rating_avg: 0, rating_count: 0, experience_years: 0, consultation_fee_min: null, ...o });

test('top rated: a non-PRO 4.8 outranks a PRO 4.0 and a featured 4.3', () => {
  const docs = [d('pro40', { rating_avg: 4.0, is_featured: true, featured_priority: 9 }), d('pro43', { rating_avg: 4.3, is_featured: true, featured_priority: 5 }), d('plain48', { rating_avg: 4.8 })];
  assert.deepEqual(sortDocs(docs, doctorOrder('rating')).map((x) => x.id), ['plain48', 'pro43', 'pro40']);
  assert.deepEqual(sortDocs(docs, doctorOrder(undefined)).map((x) => x.id), ['plain48', 'pro43', 'pro40']);
  assert.ok(!doctorOrder('rating').some((k) => k.column === 'is_featured' || k.column === 'featured_priority'));
});

test('top rated tie-breakers: review count, then experience, then id', () => {
  const docs = [
    d('b', { rating_avg: 4.5, rating_count: 10, experience_years: 5 }),
    d('a', { rating_avg: 4.5, rating_count: 10, experience_years: 5 }),
    d('c', { rating_avg: 4.5, rating_count: 10, experience_years: 9 }),
    d('e', { rating_avg: 4.5, rating_count: 30 }),
    d('f', { rating_avg: 4.5, rating_count: 2, experience_years: 40 }),
  ];
  assert.deepEqual(sortDocs(docs, doctorOrder('rating')).map((x) => x.id), ['e', 'c', 'a', 'b', 'f']);
});

test('other sorts keep their own primary key and the unique id tiebreaker', () => {
  assert.deepEqual(doctorOrder('reviews').map((k) => k.column), ['rating_count', 'id']);
  assert.deepEqual(doctorOrder('experience').map((k) => k.column), ['experience_years', 'id']);
  assert.deepEqual(doctorOrder('fee_asc').map((k) => k.column), ['consultation_fee_min', 'id']);
  assert.equal(doctorOrder('nonsense')[0]!.column, 'rating_avg');
  for (const s of ['rating', 'reviews', 'fee_asc', 'experience']) assert.equal(doctorOrder(s).at(-1)!.column, 'id');
});

test('lowest fee: numeric lower bound ascending, nulls last (a 500-1500 range sorts by 500)', () => {
  const docs = [d('none', { consultation_fee_min: null }), d('range', { consultation_fee_min: 500 }), d('cheap', { consultation_fee_min: 200 }), d('big', { consultation_fee_min: 1000 })];
  assert.deepEqual(sortDocs(docs, doctorOrder('fee_asc')).map((x) => x.id), ['cheap', 'range', 'big', 'none']);
  // a lexicographic string sort would put "1000" before "200"; numeric must not
  assert.equal(doctorOrder('fee_asc')[0]!.nullsFirst, false);
});

test('page param: 1-based, anything invalid means page 1', () => {
  assert.equal(parsePageParam('3'), 3);
  for (const bad of [undefined, null, '', '0', '-1', 'abc', '2.5', '1e3', '99999', '1001', ' 2']) assert.equal(parsePageParam(bad as string | undefined), 1);
  assert.equal(parsePageParam(['4', '5']), 4);
});

test('page boundaries: 18 doctors is 2 pages of 12 + 6; 12 is one page; 0 is none', () => {
  assert.equal(PAGE_SIZE, 12);
  assert.equal(totalPagesFor(18, PAGE_SIZE), 2);
  assert.equal(totalPagesFor(24, PAGE_SIZE), 2);
  assert.equal(totalPagesFor(25, PAGE_SIZE), 3);
  assert.equal(totalPagesFor(12, PAGE_SIZE), 1);
  assert.equal(totalPagesFor(0, PAGE_SIZE), 0);
  // zero-based offsets used by the query
  const slice = (page1: number, n: number) => ({ from: (page1 - 1) * PAGE_SIZE, to: Math.min(n, page1 * PAGE_SIZE) - 1 });
  assert.deepEqual(slice(1, 18), { from: 0, to: 11 });
  assert.deepEqual(slice(2, 18), { from: 12, to: 17 });
});

test('out of range detection', () => {
  assert.equal(isOutOfRange(3, 2), true);
  assert.equal(isOutOfRange(2, 2), false);
  assert.equal(isOutOfRange(5, 0), false); // empty result: handled as "no results", not a page problem
});

test('page window shows first, last and neighbours with gaps', () => {
  assert.deepEqual(pageWindow(1, 1), [1]);
  assert.deepEqual(pageWindow(1, 3), [1, 2, 3]);
  assert.deepEqual(pageWindow(6, 12), [1, null, 5, 6, 7, null, 12]);
  assert.deepEqual(pageWindow(3, 12), [1, 2, 3, 4, null, 12]);
  assert.deepEqual(pageWindow(4, 12), [1, 2, 3, 4, 5, null, 12]); // single-page gap is filled, not elided
  assert.deepEqual(pageWindow(12, 12), [1, null, 11, 12]);
  assert.deepEqual(pageWindow(1, 0), []);
});

test('page links keep other params; page 1 drops the param; reset removes it', () => {
  const p = new URLSearchParams('specialty=cardiologist&sort=fee_asc&rating=4.5&page=2');
  assert.equal(pageHref('/doctors', p, 3), '/doctors?specialty=cardiologist&sort=fee_asc&rating=4.5&page=3');
  assert.equal(pageHref('/doctors', p, 1), '/doctors?specialty=cardiologist&sort=fee_asc&rating=4.5');
  assert.equal(pageHref('/doctors', new URLSearchParams('page=2'), 1), '/doctors');
  const r = withPageReset(p);
  assert.equal(r.has('page'), false);
  assert.equal(r.get('specialty'), 'cardiologist');
  assert.equal(p.get('page'), '2', 'input is not mutated');
});
