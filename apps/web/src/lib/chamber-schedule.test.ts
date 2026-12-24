import test from 'node:test';
import assert from 'node:assert/strict';
import { formatRanges, getChamberStatus, groupSchedule, type ScheduleEntry } from './chamber-schedule.ts';

const labels = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
const two: ScheduleEntry[] = [
  { day: 'mon', open: '10:00', close: '13:00' },
  { day: 'mon', open: '17:00', close: '20:00' },
  { day: 'tue', open: '10:00', close: '13:00' },
  { day: 'tue', open: '17:00', close: '20:00' },
  { day: 'wed', open: '10:00', close: '13:00' },
];

test('groupSchedule keeps every session of a day and groups identical days', () => {
  const g = groupSchedule(two, labels);
  assert.equal(g.length, 2);
  assert.equal(g[0]!.daysLabel, 'Mon, Tue');
  assert.equal(formatRanges(g[0]!.ranges), '10:00 AM – 1:00 PM, 5:00 PM – 8:00 PM');
  assert.equal(g[1]!.daysLabel, 'Wed');
  assert.equal(g[1]!.ranges.length, 1);
});

// Monday 2026-12-14, IST clock → UTC instant
const at = (h: number, m: number) => new Date(Date.UTC(2026, 11, 14, h, m) - 330 * 60_000);

test('status: inside first session', () => {
  assert.deepEqual(getChamberStatus(two, at(11, 0), labels), { status: 'open_now', closesAt: '13:00' });
});
test('status: gap between sessions opens later at the evening session', () => {
  assert.deepEqual(getChamberStatus(two, at(14, 0), labels), { status: 'opens_later', opensAt: '17:00' });
});
test('status: inside the second session (was wrongly "closed" before)', () => {
  assert.deepEqual(getChamberStatus(two, at(18, 0), labels), { status: 'open_now', closesAt: '20:00' });
});
test('status: after the last session points at the next open day', () => {
  assert.deepEqual(getChamberStatus(two, at(21, 0), labels), { status: 'closed', nextOpenDay: 'Tue' });
});
test('status is evaluated in IST, not the device zone', () => {
  // 05:30 UTC = 11:00 IST regardless of where the code runs
  assert.deepEqual(getChamberStatus(two, new Date('2026-12-14T05:30:00Z'), labels), { status: 'open_now', closesAt: '13:00' });
});
test('status: no sessions at all', () => {
  assert.deepEqual(getChamberStatus([], at(11, 0), labels), { status: 'closed', nextOpenDay: null });
});
