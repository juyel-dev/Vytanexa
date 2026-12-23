import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isoWeekday, istToday, scheduleActionSchema, toMinutes, toTime, validity } from './admin-schedule.ts';

test('time, IST date and weekday helpers', () => {
  assert.equal(toTime(toMinutes('09:05')), '09:05');
  assert.equal(istToday(new Date('2026-12-22T19:00:00Z')), '2026-12-23');
  assert.equal(isoWeekday('2026-12-23'), 3);
  assert.equal(isoWeekday('2026-12-27'), 7);
});

test('validity is judged against today', () => {
  assert.equal(validity('1900-01-01', '2026-12-15', '2026-12-23'), 'expired');
  assert.equal(validity('2026-12-24', '9999-12-31', '2026-12-23'), 'upcoming');
  assert.equal(validity('2026-12-23', '2026-12-23', '2026-12-23'), 'current');
});

test('rejects bad schedule input', () => {
  assert.equal(scheduleActionSchema.safeParse({ action: 'day_late', minutes: 20 }).success, false);
  assert.equal(scheduleActionSchema.safeParse({ action: 'delete_session', sessionId: 'x' }).success, false);
});
