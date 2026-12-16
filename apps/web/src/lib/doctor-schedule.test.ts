import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VALIDITY_UNBOUNDED_FROM,
  overlapsDay,
  regularHoursOn,
  isExtraSession,
  resolveDay,
  sessionAppliesOn,
  statusOf,
  travelWarnings,
  validityFromDate,
  validityFromInput,
  validityToDate,
  validityToInput,
  type ExceptionRow,
  type SessionRow,
} from './doctor-schedule.ts';

// 2026-12-14 is a Monday.
const MON = '2026-12-14';
const sessions: SessionRow[] = [
  { id: 's1', chamber_id: 'A', weekday: 1, start_min: 600, end_min: 780 }, // 10:00–13:00
  { id: 's2', chamber_id: 'B', weekday: 1, start_min: 1020, end_min: 1200 }, // 17:00–20:00
  { id: 's3', chamber_id: 'A', weekday: 2, start_min: 600, end_min: 780 }, // Tue
];
const ex = (e: Partial<ExceptionRow> & Pick<ExceptionRow, 'id' | 'kind'>): ExceptionRow => ({
  on_date: MON,
  session_id: null,
  chamber_id: null,
  start_min: null,
  end_min: null,
  note: null,
  ...e,
});

test('resolveDay returns only that weekday, sorted, with several sessions kept', () => {
  const d = resolveDay(sessions, [], MON);
  assert.deepEqual(d.map((i) => i.sessionId), ['s1', 's2']);
  assert.ok(d.every((i) => !i.cancelled && i.source === 'weekly'));
});

test('cancel keeps the item visible but flagged', () => {
  const d = resolveDay(sessions, [ex({ id: 'e1', kind: 'cancel', session_id: 's1', note: 'leave' })], MON);
  assert.equal(d[0]!.cancelled, true);
  assert.equal(d[0]!.note, 'leave');
  assert.equal(d[1]!.cancelled, false);
});

test('change replaces time and chamber and remembers the usual time', () => {
  const d = resolveDay(
    sessions,
    [ex({ id: 'e2', kind: 'change', session_id: 's1', chamber_id: 'B', start_min: 540, end_min: 660 })],
    MON
  );
  assert.equal(d[0]!.source, 'changed');
  assert.equal(d[0]!.chamberId, 'B');
  assert.equal(d[0]!.startMin, 540);
  assert.equal(d[0]!.usualStartMin, 600);
});

test('add inserts an extra session in time order', () => {
  const d = resolveDay(sessions, [ex({ id: 'e3', kind: 'add', chamber_id: 'A', start_min: 840, end_min: 900 })], MON);
  assert.deepEqual(d.map((i) => i.source), ['weekly', 'added', 'weekly']);
});

test('exceptions for another date are ignored', () => {
  const d = resolveDay(sessions, [ex({ id: 'e4', kind: 'cancel', session_id: 's1', on_date: '2026-12-21' })], MON);
  assert.equal(d[0]!.cancelled, false);
});

// 2026-12-14 12:00 IST = 06:30 UTC
const at = (h: number, m: number) => new Date(Date.UTC(2026, 11, 14, h, m) - 330 * 60_000);

test('statusOf: upcoming with countdown, active with progress, completed', () => {
  const item = { startMin: 600, endMin: 780, cancelled: false };
  assert.deepEqual(statusOf(item, MON, at(9, 0)), { kind: 'upcoming', minutesUntil: 60 });
  const act = statusOf(item, MON, at(11, 30));
  assert.equal(act.kind, 'active');
  if (act.kind === 'active') {
    assert.equal(act.minutesLeft, 90);
    assert.equal(act.progress, 0.5);
  }
  assert.deepEqual(statusOf(item, MON, at(13, 0)), { kind: 'completed' });
});

test('statusOf: other days and cancelled', () => {
  const item = { startMin: 600, endMin: 780, cancelled: false };
  assert.deepEqual(statusOf(item, '2026-12-13', at(9, 0)), { kind: 'completed' });
  assert.deepEqual(statusOf(item, '2026-12-15', at(9, 0)), { kind: 'upcoming', minutesUntil: null });
  assert.deepEqual(statusOf({ ...item, cancelled: true }, MON, at(11, 0)), { kind: 'cancelled' });
});

test('travelWarnings flags a short gap between different chambers only', () => {
  const day = resolveDay(
    [
      { id: 'a', chamber_id: 'A', weekday: 1, start_min: 600, end_min: 720 },
      { id: 'b', chamber_id: 'B', weekday: 1, start_min: 730, end_min: 800 },
      { id: 'c', chamber_id: 'B', weekday: 1, start_min: 805, end_min: 900 },
    ],
    [],
    MON
  );
  const w = travelWarnings(day);
  assert.equal(w.length, 1);
  assert.equal(w[0]!.gapMin, 10);
});

test('overlapsDay ignores cancelled sessions and touching edges', () => {
  const day = resolveDay(sessions, [ex({ id: 'e5', kind: 'cancel', session_id: 's1' })], MON);
  assert.equal(overlapsDay(day, 600, 780), null);
  assert.equal(overlapsDay(day, 1100, 1300)?.sessionId, 's2');
  assert.equal(overlapsDay(day, 1200, 1260), null);
});

test('seasonal validity window gates a weekly session', () => {
  const seasonal: SessionRow[] = [
    { id: 'v1', chamber_id: 'A', weekday: 1, start_min: 600, end_min: 780, effective_from: '2026-12-07', effective_to: '2026-12-31' },
    { id: 'v2', chamber_id: 'B', weekday: 1, start_min: 1020, end_min: 1200, effective_from: '2027-01-04', effective_to: '2027-01-25' },
  ];
  // Inside season 1, before season 2 starts
  assert.deepEqual(resolveDay(seasonal, [], MON).map((i) => i.sessionId), ['v1']);
  // Season 2 has begun; season 1 has ended
  assert.deepEqual(resolveDay(seasonal, [], '2027-01-04').map((i) => i.sessionId), ['v2']);
  // After both windows
  assert.deepEqual(resolveDay(seasonal, [], '2027-02-01'), []);
});

test('validity helpers map sentinel bounds to empty inputs', () => {
  assert.equal(validityFromInput('1900-01-01'), '');
  assert.equal(validityToInput('9999-12-31'), '');
  assert.equal(validityFromInput('2027-01-01'), '2027-01-01');
  assert.equal(validityFromInput(null), '');
  assert.equal(validityFromDate(''), VALIDITY_UNBOUNDED_FROM);
  assert.equal(validityToDate('2027-03-31'), '2027-03-31');
  assert.equal(sessionAppliesOn({ effective_from: '2027-01-01', effective_to: '2027-01-31' }, '2027-01-31'), true);
  assert.equal(sessionAppliesOn({ effective_from: '2027-01-01', effective_to: '2027-01-31' }, '2027-02-01'), false);
});

// ---- Regular weekly hours: one date-aware source of truth (#289) ----

const seasons = [
  { chamber_id: 'A', weekday: 1, start_min: 600, end_min: 780, effective_from: '2026-10-05', effective_to: '2026-12-13' }, // expired
  { chamber_id: 'A', weekday: 1, start_min: 600, end_min: 780, effective_from: '2026-12-14', effective_to: '2027-02-28' }, // current
  { chamber_id: 'A', weekday: 3, start_min: 1020, end_min: 1200, effective_from: '2027-03-01', effective_to: '2027-05-31' }, // future
  { chamber_id: 'B', weekday: 2, start_min: 540, end_min: 600, effective_from: '1900-01-01', effective_to: '9999-12-31' }, // ongoing, other chamber
];

test('regular hours before any validity window are empty, and a future season is excluded', () => {
  assert.deepEqual(regularHoursOn(seasons, 'A', '2026-10-04'), []);
  // During the expired season's last day only that season applies; the later seasons are not shown early.
  assert.deepEqual(regularHoursOn(seasons, 'A', '2026-12-13'), [{ day: 'mon', open: '10:00', close: '13:00' }]);
  assert.ok(!regularHoursOn(seasons, 'A', '2026-12-13').some((s) => s.day === 'wed'));
});

test('regular hours within the window include only the current season', () => {
  assert.deepEqual(regularHoursOn(seasons, 'A', '2026-12-14'), [{ day: 'mon', open: '10:00', close: '13:00' }]);
  assert.deepEqual(regularHoursOn(seasons, 'A', '2027-02-28'), [{ day: 'mon', open: '10:00', close: '13:00' }]);
});

test('regular hours roll over by date alone: expired at the day after, future starts on its first day', () => {
  assert.deepEqual(regularHoursOn(seasons, 'A', '2027-02-28').length, 1);
  assert.deepEqual(regularHoursOn(seasons, 'A', '2027-03-01'), [{ day: 'wed', open: '17:00', close: '20:00' }]);
  assert.deepEqual(regularHoursOn(seasons, 'A', '2027-06-01'), []);
});

test('regular hours are per chamber and ongoing routines always apply', () => {
  assert.deepEqual(regularHoursOn(seasons, 'B', '2030-01-01'), [{ day: 'tue', open: '09:00', close: '10:00' }]);
});

test('editing a season changes regular hours by its new dates', () => {
  const edited = seasons.map((s) => (s.effective_from === '2027-03-01' ? { ...s, effective_from: '2026-12-20' } : s));
  assert.deepEqual(
    regularHoursOn(edited, 'A', '2026-12-20').map((s) => s.day),
    ['mon', 'wed'],
  );
});

test('extra means added for today only; later dates are normal schedule', () => {
  assert.equal(isExtraSession('added', '2026-12-16', '2026-12-16'), true);
  assert.equal(isExtraSession('added', '2026-12-17', '2026-12-16'), false);
  assert.equal(isExtraSession('added', '2027-01-20', '2026-12-16'), false);
  assert.equal(isExtraSession('changed', '2026-12-16', '2026-12-16'), false);
  assert.equal(isExtraSession('weekly', '2026-12-16', '2026-12-16'), false);
});
