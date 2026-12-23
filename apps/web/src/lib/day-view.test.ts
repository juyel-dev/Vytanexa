import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampDayKey, lastDayKey, visitsOn, visitState } from './day-view.ts';

const row = (start_min: number, end_min: number, chamber_id = 'a', on_date = '2026-12-23', is_available = true) =>
  ({ on_date, chamber_id, start_min, end_min, is_available });

test('window is today plus 13 days and picks are clamped into it', () => {
  assert.equal(lastDayKey('2026-12-23'), '2027-01-05');
  assert.equal(clampDayKey('2026-12-01', '2026-12-23'), '2026-12-23');
  assert.equal(clampDayKey('2027-03-01', '2026-12-23'), '2027-01-05');
  assert.equal(clampDayKey('2026-12-30', '2026-12-23'), '2026-12-30');
});

test('visits are filtered by date and chamber and sorted by time', () => {
  const rows = [row(900, 1200), row(420, 660), row(690, 840, 'b'), row(420, 660, 'a', '2026-12-24')];
  assert.deepEqual(visitsOn(rows, '2026-12-23', null).map((r) => r.start_min), [420, 690, 900]);
  assert.deepEqual(visitsOn(rows, '2026-12-23', 'b').map((r) => r.start_min), [690]);
});

test('state follows the timetable, with an exclusive end', () => {
  const now = { dateKey: '2026-12-23', minutes: 660 };
  assert.equal(visitState(row(420, 660), now), 'past');
  assert.equal(visitState(row(660, 700), now), 'now');
  assert.equal(visitState(row(900, 1200), now), 'upcoming');
  assert.equal(visitState(row(420, 660, 'a', '2026-12-24'), now), 'upcoming');
  assert.equal(visitState(row(660, 700, 'a', '2026-12-23', false), now), 'cancelled');
});
