import test from 'node:test';
import assert from 'node:assert/strict';
import { isScheduleConfirmSnoozed, scheduleConfirmSnoozeKey } from './schedule-confirm.ts';

test('schedule reminder snooze is isolated per doctor account', () => {
  assert.equal(scheduleConfirmSnoozeKey('doctor-a'), 'scheduleConfirmSnoozedUntil:doctor-a');
  assert.notEqual(scheduleConfirmSnoozeKey('doctor-a'), scheduleConfirmSnoozeKey('doctor-b'));
  assert.equal(scheduleConfirmSnoozeKey('doctor/a'), 'scheduleConfirmSnoozedUntil:doctor%2Fa');
});

test('schedule reminder snooze only applies while its timestamp is in the future', () => {
  assert.equal(isScheduleConfirmSnoozed(null, 100), false);
  assert.equal(isScheduleConfirmSnoozed('', 100), false);
  assert.equal(isScheduleConfirmSnoozed('not-a-timestamp', 100), false);
  assert.equal(isScheduleConfirmSnoozed('99', 100), false);
  assert.equal(isScheduleConfirmSnoozed('100', 100), false);
  assert.equal(isScheduleConfirmSnoozed('101', 100), true);
});
