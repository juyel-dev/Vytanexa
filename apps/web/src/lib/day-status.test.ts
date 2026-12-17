import test from 'node:test';
import assert from 'node:assert/strict';
import { cardMode, dayStatusError, parseDayStatus, publicLateMinutes, remainingToday, LATE_OPTIONS } from './day-status.ts';
import type { DayItem } from './doctor-schedule.ts';

const item = (over: Partial<DayItem>): DayItem => ({
  key: 'k', sessionId: 's', exceptionId: null, chamberId: 'c', startMin: 600, endMin: 780, cancelled: false,
  source: 'weekly', usualStartMin: null, usualEndMin: null, note: null, ...over,
});

test('parseDayStatus accepts late and off only', () => {
  assert.deepEqual(parseDayStatus({ kind: 'late', late_minutes: 30 }), { kind: 'late', minutes: 30 });
  assert.deepEqual(parseDayStatus({ kind: 'off', late_minutes: null }), { kind: 'off' });
  assert.equal(parseDayStatus({ kind: 'late', late_minutes: null }), null);
  assert.equal(parseDayStatus({ kind: 'late', late_minutes: 0 }), null);
  assert.equal(parseDayStatus({ kind: 'sleepy', late_minutes: 5 }), null);
  assert.equal(parseDayStatus(null), null);
});

test('late options are the four the database accepts', () => {
  assert.deepEqual([...LATE_OPTIONS], [15, 30, 60, 90]);
});

test('dayStatusError maps database messages', () => {
  assert.equal(dayStatusError({ message: 'no_sessions_left' }), 'noSessionsLeft');
  assert.equal(dayStatusError({ message: 'already_off' }), 'alreadyOff');
  assert.equal(dayStatusError({ message: 'has_custom_changes' }), 'hasCustomChanges');
  assert.equal(dayStatusError({ message: 'invalid_minutes' }), 'invalidMinutes');
  assert.equal(dayStatusError({ message: 'no_status' }), 'nothingToUndo');
  assert.equal(dayStatusError({ message: 'not_authenticated' }), 'signedOut');
  assert.equal(dayStatusError({ message: 'boom' }), 'generic');
  assert.equal(dayStatusError(null), 'generic');
});

test('remainingToday ignores finished and cancelled sessions', () => {
  const items = [item({ endMin: 780 }), item({ endMin: 1200 }), item({ endMin: 1200, cancelled: true })];
  assert.equal(remainingToday(items, 700), 2 - 0);
  assert.equal(remainingToday(items, 900), 1);
  assert.equal(remainingToday(items, 1200), 0);
});

test('cardMode', () => {
  assert.equal(cardMode(null, 0), 'hidden');
  assert.equal(cardMode(null, 2), 'actions');
  assert.equal(cardMode({ kind: 'late', minutes: 30 }, 0), 'late');
  assert.equal(cardMode({ kind: 'off' }, 3), 'off');
});

test('publicLateMinutes needs a late status and a session left today', () => {
  assert.equal(publicLateMinutes({ kind: 'late', minutes: 30 }, true), 30);
  assert.equal(publicLateMinutes({ kind: 'late', minutes: 30 }, false), null);
  assert.equal(publicLateMinutes({ kind: 'off' }, true), null);
  assert.equal(publicLateMinutes(null, true), null);
});
