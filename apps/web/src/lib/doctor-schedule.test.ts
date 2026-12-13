import test from 'node:test';
import assert from 'node:assert/strict';
import {
  overlapsDay,
  resolveDay,
  statusOf,
  travelWarnings,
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
