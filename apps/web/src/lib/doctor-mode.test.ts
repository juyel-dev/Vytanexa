import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDoctorConsolePath, isDoctorTabActive } from './doctor-mode.ts';

test('console paths are exactly the dashboard, chambers and profile', () => {
  for (const p of ['/doctor', '/doctor/chambers', '/doctor/profile']) assert.equal(isDoctorConsolePath(p), true, p);
});

test('pre-doctor pages and look-alike routes keep the patient navigation', () => {
  for (const p of ['/doctor/join', '/doctor/claim', '/doctor/request', '/doctors', '/doctors/some-slug', '/doctor/chambers/x', '/']) {
    assert.equal(isDoctorConsolePath(p), false, p);
  }
});

test('tab highlighting: dashboard is exact, others match their own path', () => {
  assert.equal(isDoctorTabActive('/doctor', '/doctor'), true);
  assert.equal(isDoctorTabActive('/doctor/chambers', '/doctor'), false);
  assert.equal(isDoctorTabActive('/doctor/chambers', '/doctor/chambers'), true);
  assert.equal(isDoctorTabActive('/doctor/profile', '/doctor/chambers'), false);
});
