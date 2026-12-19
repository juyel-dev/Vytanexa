import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ExceptionRow, SessionRow } from './doctor-schedule.ts';
import {
  activeRoutines, addMonths, dayMarks, defaultExtraTimes, isTimeInPast, monthGrid, monthKeyOf,
  repeatWeekdays, stopRoutineAction, upcomingChanges, validatePlannerForm,
} from './planner.ts';

const h = (n: number, m = 0) => n * 60 + m;
const TODAY = '2026-12-15'; // Tuesday

test('month grid is Monday-first whole weeks and marks days outside the month', () => {
  const weeks = monthGrid('2026-12');
  assert.ok(weeks.every((w) => w.length === 7));
  assert.equal(weeks[0]![0]!.key, '2026-11-30'); // 1 Dec 2026 is a Tuesday
  assert.equal(weeks[0]![0]!.inMonth, false);
  assert.equal(weeks[0]![1]!.key, '2026-12-01');
  assert.equal(weeks[weeks.length - 1]![6]!.key, '2027-01-03');
  assert.equal(weeks.flat().filter((d) => d.inMonth).length, 31);
});

test('month grid handles a month that starts on Monday and ends on Sunday', () => {
  const weeks = monthGrid('2026-06'); // 1 Jun 2026 is a Monday, 30 Jun a Tuesday
  assert.equal(weeks[0]![0]!.key, '2026-06-01');
  assert.equal(monthGrid('2027-02').flat().filter((d) => d.inMonth).length, 28);
});

test('month arithmetic crosses year boundaries', () => {
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(monthKeyOf('2026-12-15'), '2026-12');
});

test('time travel is rejected: a window that already ended today is in the past', () => {
  assert.equal(isTimeInPast(TODAY, TODAY, h(16, 42), h(13)), true); // 10:00-13:00 at 4:42 pm
  assert.equal(isTimeInPast(TODAY, TODAY, h(16, 42), h(16, 42)), true); // ends exactly now
  assert.equal(isTimeInPast(TODAY, TODAY, h(16, 42), h(18)), false); // still ahead
  assert.equal(isTimeInPast('2026-12-14', TODAY, h(0), h(23)), true); // yesterday
  assert.equal(isTimeInPast('2026-12-16', TODAY, h(23), h(10)), false); // tomorrow, any time
});

test('an ongoing window is allowed (it started earlier but has not ended)', () => {
  assert.equal(isTimeInPast(TODAY, TODAY, h(16, 42), h(19)), false);
});

test('default times: 10-13 for future days, next half hour for today', () => {
  assert.deepEqual(defaultExtraTimes('2026-12-16', TODAY, h(16, 42)), { start: '10:00', end: '13:00' });
  assert.deepEqual(defaultExtraTimes(TODAY, TODAY, h(16, 42)), { start: '17:00', end: '20:00' });
  assert.deepEqual(defaultExtraTimes(TODAY, TODAY, h(16, 59)), { start: '17:00', end: '20:00' });
  assert.deepEqual(defaultExtraTimes(TODAY, TODAY, h(17, 0)), { start: '17:30', end: '20:30' });
});

test('default times never run past midnight', () => {
  const t = defaultExtraTimes(TODAY, TODAY, h(22, 50));
  assert.ok(t.start < t.end);
  assert.equal(t.end, '23:59');
});

const base = { start: '10:00', end: '13:00', todayKey: TODAY, nowMin: h(16, 42) };
test('planner form validation', () => {
  assert.equal(validatePlannerForm({ ...base, dates: [] }), 'noDates');
  assert.equal(validatePlannerForm({ ...base, dates: ['2026-12-16'], start: '13:00', end: '10:00' }), 'timeRange');
  assert.equal(validatePlannerForm({ ...base, dates: [TODAY] }), 'past');
  assert.equal(validatePlannerForm({ ...base, dates: [TODAY], end: '19:00', start: '17:00' }), null);
  assert.equal(validatePlannerForm({ ...base, dates: ['2026-12-16', TODAY] }), 'past'); // earliest date decides
  assert.equal(validatePlannerForm({ ...base, dates: ['2026-12-16'] }), null);
  assert.equal(validatePlannerForm({ ...base, dates: ['2026-12-16'], repeat: 'weekly', repeatUntil: '2026-12-10' }), 'repeatUntil');
  // a weekly routine may start today even though today's window is over
  assert.equal(validatePlannerForm({ ...base, dates: [TODAY], repeat: 'weekly' }), null);
  assert.equal(validatePlannerForm({ ...base, dates: ['2026-12-16'], repeat: 'weekly', repeatUntil: '2027-02-28' }), null);
});

test('repeat weekdays are distinct and Monday first', () => {
  assert.deepEqual(repeatWeekdays(['2026-12-20', '2026-12-16', '2026-12-23']), [3, 7]);
});

const sessions: SessionRow[] = [
  { id: 's1', chamber_id: 'A', weekday: 2, start_min: h(10), end_min: h(13), effective_from: '1900-01-01', effective_to: '9999-12-31' },
  { id: 's2', chamber_id: 'B', weekday: 4, start_min: h(17), end_min: h(20), effective_from: '2026-12-01', effective_to: '2027-02-28' },
  { id: 's3', chamber_id: 'A', weekday: 1, start_min: h(9), end_min: h(10), effective_from: '2026-09-01', effective_to: '2026-11-30' }, // expired
];
const exceptions: ExceptionRow[] = [
  { id: 'x1', on_date: '2026-12-16', kind: 'add', session_id: null, chamber_id: 'A', start_min: h(18), end_min: h(20), note: null },
  { id: 'x2', on_date: '2026-12-22', kind: 'cancel', session_id: 's1', chamber_id: null, start_min: null, end_min: null, note: 'holiday' },
  { id: 'x0', on_date: '2026-12-10', kind: 'add', session_id: null, chamber_id: 'A', start_min: h(9), end_min: h(10), note: null },
];

test('calendar marks: weekly routine, extra, cancelled', () => {
  const m = dayMarks(sessions, exceptions, ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-22'], TODAY);
  assert.deepEqual(m['2026-12-15'], { live: 1, changed: false }); // Tue routine
  assert.deepEqual(m['2026-12-16'], { live: 1, changed: false }); // Wed has only a session added for a future date: normal schedule
  assert.deepEqual(m['2026-12-17'], { live: 1, changed: false }); // Thu season routine
  assert.deepEqual(m['2026-12-22'], { live: 0, changed: true }); // Tue cancelled
});

test('upcoming changes include extras, drop past ones, and carry the usual session for cancels', () => {
  const list = upcomingChanges(exceptions, sessions, TODAY);
  assert.deepEqual(list.map((c) => c.id), ['x1', 'x2']); // x0 is in the past
  assert.equal(list[0]!.kind, 'add');
  assert.equal(list[1]!.usualStartMin, h(10));
  assert.equal(list[1]!.note, 'holiday');
});

test('active routines exclude expired seasons and sort Monday first', () => {
  assert.deepEqual(activeRoutines(sessions, TODAY).map((s) => s.id), ['s1', 's2']);
});

test('stopping a routine: not started yet -> delete; running -> ends yesterday', () => {
  assert.deepEqual(stopRoutineAction({ effective_from: '2026-12-20', effective_to: '9999-12-31' }, TODAY), { kind: 'delete' });
  assert.deepEqual(stopRoutineAction({ effective_from: TODAY, effective_to: '9999-12-31' }, TODAY), { kind: 'delete' });
  assert.deepEqual(stopRoutineAction({ effective_from: '2026-12-01', effective_to: '2027-02-28' }, TODAY), { kind: 'end', to: '2026-12-14' });
  assert.deepEqual(stopRoutineAction({ effective_from: '1900-01-01', effective_to: '9999-12-31' }, TODAY), { kind: 'end', to: '2026-12-14' });
});

// ---- grouping identical extras ----
import { groupPlannedChanges, type PlannedChange } from './planner.ts';

const add = (id: string, date: string, start = h(10, 30), end = h(13, 30), chamber = 'A', note: string | null = null): PlannedChange => ({
  id, date, kind: 'add', chamberId: chamber, startMin: start, endMin: end, usualChamberId: null, usualStartMin: null, usualEndMin: null, note,
});
const cancel = (id: string, date: string): PlannedChange => ({
  id, date, kind: 'cancel', chamberId: null, startMin: null, endMin: null, usualChamberId: 'B', usualStartMin: h(7), usualEndMin: h(10), note: null,
});

test('identical extras on several dates collapse into one group at the first date', () => {
  const list = [add('a', '2026-12-16'), cancel('c', '2026-12-17'), add('b', '2026-12-17'), add('d', '2026-12-18')];
  const out = groupPlannedChanges(list);
  assert.deepEqual(out.map((e) => e.kind), ['group', 'single']);
  assert.deepEqual((out[0] as { changes: PlannedChange[] }).changes.map((c) => c.id), ['a', 'b', 'd']);
  assert.equal((out[1] as { change: PlannedChange }).change.id, 'c');
});

test('different time, chamber or note stay separate; a lone extra stays single', () => {
  const out = groupPlannedChanges([add('a', '2026-12-16'), add('b', '2026-12-17', h(11)), add('c', '2026-12-18', h(10, 30), h(13, 30), 'B'), add('d', '2026-12-19', h(10, 30), h(13, 30), 'A', 'camp')]);
  assert.deepEqual(out.map((e) => e.kind), ['single', 'single', 'single', 'single']);
});

test('cancels and changes are never grouped', () => {
  const out = groupPlannedChanges([cancel('a', '2026-12-16'), cancel('b', '2026-12-17')]);
  assert.deepEqual(out.map((e) => e.kind), ['single', 'single']);
});

test('selection stops at the database limit of 31 dates', async () => {
  const { addDatesWithinLimit, MAX_PLANNER_DATES } = await import('./planner.ts');
  assert.equal(MAX_PLANNER_DATES, 31);
  const day = (n: number) => `2027-01-${String(n).padStart(2, '0')}`;
  const thirty = Array.from({ length: 30 }, (_, i) => day(i + 1));
  assert.equal(addDatesWithinLimit(thirty, [day(31)]).length, 31);
  assert.equal(addDatesWithinLimit(addDatesWithinLimit(thirty, [day(31)]), ['2027-02-01']).length, 31);
  // several weekdays at once only fill the room that is left
  assert.deepEqual(addDatesWithinLimit(thirty, ['2027-02-01', '2027-02-08', '2027-02-15']), [...thirty, '2027-02-01']);
  // repeats are ignored and the result stays sorted
  assert.deepEqual(addDatesWithinLimit(['2027-01-05'], ['2027-01-02', '2027-01-05']), ['2027-01-02', '2027-01-05']);
});
