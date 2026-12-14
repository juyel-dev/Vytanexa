import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionRpcError, sessionsForChamber, validateSessionForm } from './session-manage.ts';

test('validateSessionForm requires a day and a real range', () => {
  assert.equal(validateSessionForm([], '10:00', '13:00'), 'noDays');
  assert.equal(validateSessionForm([1], '13:00', '10:00'), 'timeRange');
  assert.equal(validateSessionForm([1], '10:00', '10:00'), 'timeRange');
  assert.equal(validateSessionForm([1], '', '10:00'), 'timeRange');
  assert.equal(validateSessionForm([1, 2], '10:00', '13:00'), null);
});

test('sessionRpcError reads the clash detail of an overlap', () => {
  const r = sessionRpcError({
    message: 'session_overlap',
    details: '{"end": "13:00", "start": "10:00", "chamber_name": "City Care"}',
  });
  assert.deepEqual(r, { kind: 'overlap', clash: { chamber: 'City Care', start: '10:00', end: '13:00' } });
});

test('sessionRpcError still reports an overlap without usable detail', () => {
  assert.deepEqual(sessionRpcError({ message: 'session_overlap', details: null }), { kind: 'overlap' });
  assert.deepEqual(sessionRpcError({ message: 'session_overlap', details: 'not json' }), { kind: 'overlap' });
});

test('sessionRpcError maps the other known codes and falls back to generic', () => {
  assert.equal(sessionRpcError({ message: 'invalid_time_range' }).kind, 'timeRange');
  assert.equal(sessionRpcError({ message: 'too_many_sessions' }).kind, 'tooMany');
  assert.equal(sessionRpcError({ message: 'chamber_not_found' }).kind, 'gone');
  assert.equal(sessionRpcError({ message: 'session_not_found' }).kind, 'gone');
  assert.equal(sessionRpcError({ message: 'not_authenticated' }).kind, 'signedOut');
  assert.equal(sessionRpcError({ message: 'boom' }).kind, 'generic');
  assert.equal(sessionRpcError(null).kind, 'generic');
});

test('sessionsForChamber filters one chamber and sorts by day then time', () => {
  const rows = [
    { id: 'a', chamber_id: 'A', weekday: 3, start_min: 600, end_min: 700 },
    { id: 'b', chamber_id: 'B', weekday: 1, start_min: 600, end_min: 700 },
    { id: 'c', chamber_id: 'A', weekday: 1, start_min: 1000, end_min: 1100 },
    { id: 'd', chamber_id: 'A', weekday: 1, start_min: 500, end_min: 560 },
  ];
  assert.deepEqual(sessionsForChamber(rows, 'A').map((r) => r.id), ['d', 'c', 'a']);
});

test('sessionRpcError maps the one-day change codes', () => {
  assert.equal(sessionRpcError({ message: 'too_many_exceptions' }).kind, 'tooManyChanges');
  assert.equal(sessionRpcError({ message: 'invalid_date' }).kind, 'invalidDate');
  assert.equal(sessionRpcError({ message: 'session_not_on_date' }).kind, 'notOnDate');
  assert.equal(sessionRpcError({ message: 'exception_not_found' }).kind, 'gone');
});
