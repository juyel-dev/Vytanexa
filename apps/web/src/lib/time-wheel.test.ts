import test from 'node:test';
import assert from 'node:assert/strict';
import { durationMinutes, format12, fromWheel, toWheel, WHEEL_HOURS, WHEEL_MINUTES } from './time-wheel.ts';

test('12 AM is 00:xx and 12 PM is 12:xx', () => {
  assert.deepEqual(toWheel('00:00'), { hour: 12, minute: 0, period: 'AM' });
  assert.deepEqual(toWheel('00:59'), { hour: 12, minute: 59, period: 'AM' });
  assert.deepEqual(toWheel('12:00'), { hour: 12, minute: 0, period: 'PM' });
  assert.equal(fromWheel({ hour: 12, minute: 0, period: 'AM' }), '00:00');
  assert.equal(fromWheel({ hour: 12, minute: 30, period: 'PM' }), '12:30');
});

test('afternoon and evening hours convert both ways', () => {
  assert.deepEqual(toWheel('13:05'), { hour: 1, minute: 5, period: 'PM' });
  assert.deepEqual(toWheel('23:59'), { hour: 11, minute: 59, period: 'PM' });
  assert.equal(fromWheel({ hour: 1, minute: 5, period: 'PM' }), '13:05');
  assert.equal(fromWheel({ hour: 11, minute: 59, period: 'PM' }), '23:59');
  assert.equal(fromWheel({ hour: 9, minute: 0, period: 'AM' }), '09:00');
});

test('every minute of every day round-trips', () => {
  for (let h = 0; h < 24; h += 1) {
    for (let m = 0; m < 60; m += 1) {
      const v = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const w = toWheel(v);
      assert.ok(w, v);
      assert.equal(fromWheel(w!), v);
    }
  }
});

test('wheel offers 12 hours and all 60 minutes', () => {
  assert.equal(WHEEL_HOURS.length, 12);
  assert.equal(WHEEL_HOURS[0], 1);
  assert.equal(WHEEL_HOURS[11], 12);
  assert.equal(WHEEL_MINUTES.length, 60);
  assert.equal(WHEEL_MINUTES[7], 7);
  assert.equal(WHEEL_MINUTES[59], 59);
});

test('malformed values are rejected', () => {
  for (const bad of ['', '9:00', '24:00', '10:60', 'ab:cd', '10:00:00']) assert.equal(toWheel(bad), null, bad);
  assert.equal(format12('nope'), '');
});

test('format12 shows minutes padded and a single-digit hour', () => {
  assert.equal(format12('10:00'), '10:00 AM');
  assert.equal(format12('13:05'), '1:05 PM');
  assert.equal(format12('00:07'), '12:07 AM');
  assert.equal(format12('12:00'), '12:00 PM');
});

test('durationMinutes needs end after start', () => {
  assert.equal(durationMinutes('10:00', '13:00'), 180);
  assert.equal(durationMinutes('10:00', '10:01'), 1);
  assert.equal(durationMinutes('13:00', '10:00'), null);
  assert.equal(durationMinutes('10:00', '10:00'), null);
  assert.equal(durationMinutes('', '10:00'), null);
});
