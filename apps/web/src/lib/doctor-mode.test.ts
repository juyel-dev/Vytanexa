import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isDoctorConsolePath,
  isDoctorTabActive,
  isPublicDoctorProfilePath,
  modeCookieValue,
  shouldDefaultToDoctorMode,
} from './doctor-mode.ts';

test('console paths include Home, Requests, Chambers and Profile', () => {
  for (const p of ['/doctor', '/doctor/requests', '/doctor/notifications', '/doctor/chambers', '/doctor/profile', '/doctor/profile/edit']) assert.equal(isDoctorConsolePath(p), true, p);
  assert.equal(isDoctorConsolePath('/doctor/requests/123'), true);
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
  assert.equal(isDoctorTabActive('/doctor/profile/edit', '/doctor/profile'), true);
  assert.equal(isDoctorTabActive('/doctor/requests', '/doctor/requests'), true);
  assert.equal(isDoctorTabActive('/doctor/requests/123', '/doctor/requests'), true);
});

test('the schedule page is a console path and keeps the Chambers tab lit', () => {
  assert.equal(isDoctorConsolePath('/doctor/schedule'), true);
  assert.equal(isDoctorTabActive('/doctor/schedule', '/doctor/chambers'), true);
  assert.equal(isDoctorTabActive('/doctor/schedule', '/doctor'), false);
  assert.equal(isDoctorTabActive('/doctor/schedule', '/doctor/profile'), false);
  assert.equal(isDoctorConsolePath('/doctor/schedule/manage'), true);
  assert.equal(isDoctorTabActive('/doctor/schedule/manage', '/doctor/chambers'), true);
});

test('a doctor defaults to Doctor Mode without an explicit User Mode choice', () => {
  assert.equal(shouldDefaultToDoctorMode(true, 'user-1', null), true);
  assert.equal(shouldDefaultToDoctorMode(true, 'user-1', modeCookieValue('user-1', 'doctor')), true);
});

test('a doctor who chose User Mode stays in User Mode', () => {
  assert.equal(shouldDefaultToDoctorMode(true, 'user-1', modeCookieValue('user-1', 'user')), false);
});

test('mode preference from another account cannot override this account', () => {
  assert.equal(shouldDefaultToDoctorMode(true, 'user-2', modeCookieValue('user-1', 'user')), true);
});

test('a non-doctor never defaults to Doctor Mode', () => {
  assert.equal(shouldDefaultToDoctorMode(false, 'user-1', null), false);
});

test('own public profile stays reachable in Doctor Mode (Preview Public)', () => {
  assert.equal(isPublicDoctorProfilePath('/doctors/ananya-sen'), true);
  assert.equal(isPublicDoctorProfilePath('/doctors'), false);
  assert.equal(isPublicDoctorProfilePath('/doctors/a/b'), false);
  assert.equal(isPublicDoctorProfilePath(undefined), false);
  assert.equal(shouldDefaultToDoctorMode(true, 'user-1', null, '/doctors/ananya-sen'), false);
  assert.equal(shouldDefaultToDoctorMode(true, 'user-1', modeCookieValue('user-1', 'doctor'), '/doctors/ananya-sen'), false);
  // Other patient pages still default a doctor to the console.
  assert.equal(shouldDefaultToDoctorMode(true, 'user-1', null, '/account'), true);
  assert.equal(shouldDefaultToDoctorMode(true, 'user-1', null, '/'), true);
});
