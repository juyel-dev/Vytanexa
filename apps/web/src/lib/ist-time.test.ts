import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, formatMinutes, istNow, isDateKey, parseHHMM, weekdayOf } from './ist-time.ts';

test('istNow converts UTC to IST, including across midnight', () => {
  // 2026-12-13 19:00 UTC = 2026-12-14 00:30 IST (Monday)
  const r = istNow(new Date('2026-12-13T19:00:00Z'));
  assert.deepEqual(r, { dateKey: '2026-12-14', weekday: 1, minutes: 30 });
});

test('istNow is independent of device time zone for the same instant', () => {
  const a = istNow(new Date('2026-12-13T05:00:00Z')); // 10:30 IST Sunday
  assert.equal(a.dateKey, '2026-12-13');
  assert.equal(a.weekday, 7);
  assert.equal(a.minutes, 630);
});

test('weekdayOf / addDays handle month and year edges', () => {
  assert.equal(weekdayOf('2026-12-13'), 7);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('isDateKey rejects impossible dates', () => {
  assert.equal(isDateKey('2026-02-30'), false);
  assert.equal(isDateKey('2026-12-13'), true);
  assert.equal(isDateKey('13-12-2026'), false);
});

test('parseHHMM / formatMinutes round-trip and reject bad input', () => {
  assert.equal(parseHHMM('09:05'), 545);
  assert.equal(formatMinutes(545), '09:05');
  assert.equal(parseHHMM('24:00'), null);
  assert.equal(parseHHMM('9:05'), null);
});
