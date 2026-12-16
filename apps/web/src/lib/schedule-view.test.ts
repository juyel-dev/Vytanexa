import { test } from 'node:test';
import assert from 'node:assert/strict';
import { istNow } from './ist-time.ts';
import type { DayItem } from './doctor-schedule.ts';
import {
  NO_FILTERS, clampDateKey, filterDayItems, hasActiveFilters, resolveSelectedKey, selectionFor, type DayFilters,
} from './schedule-view.ts';

const item = (key: string, chamberId: string, startMin: number, endMin: number, extra: Partial<DayItem> = {}): DayItem => ({
  key, sessionId: key, exceptionId: null, chamberId, startMin, endMin, cancelled: false, source: 'weekly',
  usualStartMin: null, usualEndMin: null, note: null, ...extra,
});
const h = (n: number) => n * 60;

const items: DayItem[] = [
  item('morning', 'A', h(9), h(12)),
  item('noon', 'B', h(12), h(14), { source: 'changed', usualStartMin: h(11), usualEndMin: h(13) }),
  item('evening', 'A', h(17), h(20)),
  item('late', 'H', h(20), h(22), { source: 'added' }),
  item('cancelledEve', 'B', h(18), h(19), { cancelled: true }),
];
// Pretend it is 13:00: morning done, noon active, evening/late upcoming, cancelledEve cancelled.
const kindOf = (i: DayItem) => (i.cancelled ? 'cancelled' : i.endMin <= h(13) ? 'completed' : i.startMin <= h(13) ? 'active' : 'upcoming');
const F = (p: Partial<DayFilters>): DayFilters => ({ ...NO_FILTERS, ...p });
const keys = (xs: DayItem[]) => xs.map((x) => x.key);

test('selected chamber + time: the active session of that chamber, else later ones of that chamber', () => {
  assert.deepEqual(keys(filterDayItems(items, F({ chamberId: 'A', timeMin: h(10) }), kindOf).visible), ['morning']);
  assert.deepEqual(keys(filterDayItems(items, F({ chamberId: 'A', timeMin: h(13) }), kindOf).visible), ['evening']);
});

test('active session at the selected time wins over later sessions', () => {
  const r = filterDayItems(items, F({ timeMin: h(12) + 30 }), kindOf);
  assert.equal(r.activeAtTime?.key, 'noon');
  assert.deepEqual(keys(r.visible), ['noon']);
});

test('no active session: only later sessions, never earlier / past ones', () => {
  const r = filterDayItems(items, F({ timeMin: h(15) }), kindOf);
  assert.equal(r.activeAtTime, null);
  assert.deepEqual(keys(r.visible), ['evening', 'late']);
});

test('cancelled sessions are never available at a time', () => {
  const r = filterDayItems(items, F({ timeMin: h(18) + 30 }), kindOf);
  assert.ok(!keys(r.visible).includes('cancelledEve'));
  assert.deepEqual(keys(r.visible), ['evening']);
});

test('the end minute is exclusive, the start minute inclusive', () => {
  assert.equal(filterDayItems(items, F({ timeMin: h(12) }), kindOf).activeAtTime?.key, 'noon');
  assert.equal(filterDayItems(items, F({ timeMin: h(14) }), kindOf).activeAtTime, null);
});

test('status filters', () => {
  assert.deepEqual(keys(filterDayItems(items, F({ status: 'cancelled' }), kindOf).visible), ['cancelledEve']);
  assert.deepEqual(keys(filterDayItems(items, F({ status: 'completed' }), kindOf).visible), ['morning']);
  assert.deepEqual(keys(filterDayItems(items, F({ status: 'live' }), kindOf).visible), ['noon']);
  assert.deepEqual(keys(filterDayItems(items, F({ status: 'upcoming' }), kindOf).visible), ['evening', 'late']);
});

test('changed filter covers changed and extra sessions', () => {
  assert.deepEqual(keys(filterDayItems(items, F({ status: 'changed' }), kindOf).visible), ['noon', 'late']);
});

test('status + time combination', () => {
  assert.deepEqual(keys(filterDayItems(items, F({ status: 'upcoming', timeMin: h(15) }), kindOf).visible), ['evening', 'late']);
  // a completed-only filter never resurrects past sessions through the time rule
  assert.deepEqual(keys(filterDayItems(items, F({ status: 'completed', timeMin: h(15) }), kindOf).visible), []);
});

test('hidden chamber can be filtered', () => {
  assert.deepEqual(keys(filterDayItems(items, F({ chamberId: 'H' }), kindOf).visible), ['late']);
});

test('clearing all filters restores every session', () => {
  const some = F({ chamberId: 'A', timeMin: h(10), status: 'upcoming' });
  assert.equal(hasActiveFilters(some), true);
  assert.equal(hasActiveFilters(NO_FILTERS), false);
  assert.equal(filterDayItems(items, NO_FILTERS, kindOf).visible.length, items.length);
});

// ---------- IST midnight rollover ----------

const startKey = '2026-12-14'; // Monday
const count = 61;

test('IST midnight boundary is exact (UTC 18:29:59 vs 18:30:00)', () => {
  assert.equal(istNow(new Date('2026-12-15T18:29:59Z')).dateKey, '2026-12-15');
  assert.equal(istNow(new Date('2026-12-15T18:30:00Z')).dateKey, '2026-12-16');
});

test('following today moves to the next date after IST midnight', () => {
  const before = istNow(new Date('2026-12-15T18:29:59Z')).dateKey;
  const after = istNow(new Date('2026-12-15T18:30:00Z')).dateKey;
  assert.equal(resolveSelectedKey(null, before, startKey, count), '2026-12-15');
  assert.equal(resolveSelectedKey(null, after, startKey, count), '2026-12-16');
});

test('a deliberate date selection is not overridden by midnight', () => {
  assert.equal(resolveSelectedKey('2026-12-20', '2026-12-15', startKey, count), '2026-12-20');
  assert.equal(resolveSelectedKey('2026-12-20', '2026-12-16', startKey, count), '2026-12-20');
});

test('navigating onto Today re-enables following; elsewhere stores the date', () => {
  assert.equal(selectionFor('2026-12-15', '2026-12-15', startKey, count), null);
  assert.equal(selectionFor('2026-12-17', '2026-12-15', startKey, count), '2026-12-17');
});

test('selection is clamped to the window', () => {
  assert.equal(clampDateKey('2026-01-01', startKey, count), startKey);
  assert.equal(clampDateKey('2030-01-01', startKey, count), '2027-02-12');
  assert.equal(resolveSelectedKey(null, '2030-01-01', startKey, count), '2027-02-12');
});

test('on a later date an added session is normal schedule, so the Changed filter skips it', () => {
  assert.deepEqual(keys(filterDayItems(items, F({ status: 'changed' }), kindOf, false).visible), ['noon']);
});
