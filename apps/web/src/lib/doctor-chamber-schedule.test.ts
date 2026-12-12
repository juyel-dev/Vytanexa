import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayRuns, formatClock, scheduleRows } from './doctor-chamber-schedule.ts';

test('clock values become 12-hour times', () => {
  assert.equal(formatClock('10:00'), '10:00 AM');
  assert.equal(formatClock('00:30'), '12:30 AM');
  assert.equal(formatClock('12:00'), '12:00 PM');
  assert.equal(formatClock('17:05:00'), '5:05 PM');
  assert.equal(formatClock('soon'), 'soon');
});

test('identical timings are grouped, split sessions repeat a day, closed days are named', () => {
  const rows = scheduleRows([
    ...(['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const).map((day) => ({ day, open: '10:00', close: '13:00' })),
    ...(['mon', 'wed', 'fri'] as const).map((day) => ({ day, open: '17:00', close: '20:00' })),
  ]);
  assert.deepEqual(rows, [
    { days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'], open: '10:00', close: '13:00' },
    { days: ['mon', 'wed', 'fri'], open: '17:00', close: '20:00' },
    { days: ['sun'], open: null, close: null },
  ]);
});

test('no schedule means no rows; a full week has no closed row', () => {
  assert.deepEqual(scheduleRows(null), []);
  assert.deepEqual(scheduleRows([]), []);
  const week = (['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const).map((day) => ({ day, open: '09:00', close: '12:00' }));
  assert.equal(scheduleRows(week).length, 1);
});

test('day runs split on gaps', () => {
  assert.deepEqual(dayRuns(['mon', 'tue', 'wed', 'fri', 'sun']), [['mon', 'tue', 'wed'], ['fri'], ['sun']]);
  assert.deepEqual(dayRuns(['mon', 'wed', 'fri']), [['mon'], ['wed'], ['fri']]);
});
