import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayPhone, parsePendingCall, telHref, whatsappHref } from './doctor-requests.ts';

test('whatsapp links add the India code to 10-digit numbers only', () => {
  assert.equal(whatsappHref('98765 43210'), 'https://wa.me/919876543210');
  assert.equal(whatsappHref('+91 98765-43210'), 'https://wa.me/919876543210');
  assert.equal(whatsappHref('12345'), null);
  assert.equal(whatsappHref(''), null);
});

test('tel links keep only digits and a leading plus', () => {
  assert.equal(telHref('98765 43210'), 'tel:9876543210');
  assert.equal(telHref('+91 (98765) 43210'), 'tel:+919876543210');
});

test('display phone groups a 10-digit number', () => {
  assert.equal(displayPhone('9876543210'), '98765 43210');
  assert.equal(displayPhone('+91 98765 43210'), '+91 98765 43210');
});

test('pending call is ignored when stale, in the future, or malformed', () => {
  const now = 1_000_000_000_000;
  assert.deepEqual(parsePendingCall(JSON.stringify({ id: 'a', at: now - 60_000 }), now), { id: 'a', at: now - 60_000 });
  assert.equal(parsePendingCall(JSON.stringify({ id: 'a', at: now - 7 * 3600_000 }), now), null);
  assert.equal(parsePendingCall(JSON.stringify({ id: 'a', at: now + 10 * 60_000 }), now), null);
  assert.equal(parsePendingCall('not json', now), null);
  assert.equal(parsePendingCall(JSON.stringify({ id: 5 }), now), null);
  assert.equal(parsePendingCall(null, now), null);
});
