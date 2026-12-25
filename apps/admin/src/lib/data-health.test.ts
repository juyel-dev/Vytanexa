import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkDoctor, checkHospital, healthScore, isValidPhone, type DoctorRow } from './data-health.ts';

const doctor: DoctorRow = {
  id: 'd1', slug: 'a', name_translations: { bn: 'ডা. ক' }, photo_url: 'x', bio_translations: { bn: 'y' },
  degree: ['MBBS'], registration_no: '1', verification_status: 'verified',
};
const chamber = { id: 'c1', doctor_id: 'd1', phone: '+91 98765-43210', latitude: 26.3, longitude: 89.4, map_link: null };

test('phone formats', () => {
  for (const ok of ['9876543210', '+919876543210', '03582-222333', '1800 123 4567', '9876543210 / 9123456780']) assert.ok(isValidPhone(ok), ok);
  for (const bad of ['', null, '12345', 'call me', '0000000000', '9876543210, 12']) assert.equal(isValidPhone(bad), false, String(bad));
});

test('complete doctor has no issues', () => {
  assert.deepEqual(checkDoctor(doctor, [chamber], new Set(['c1'])).issues, []);
});

test('doctor without chamber, and chamber without current hours', () => {
  assert.deepEqual(checkDoctor(doctor, [], new Set()).issues, ['no_chamber']);
  assert.deepEqual(checkDoctor(doctor, [chamber], new Set()).issues, ['no_hours']);
});

test('hospital issues and score ignore low severity', () => {
  const h = checkHospital({
    id: 'h1', slug: 'h', name_translations: null, phone: '12', verification_status: 'pending',
    latitude: null, longitude: null, map_link: ' ', cover_image_url: null, description_translations: {},
  });
  assert.deepEqual(h.issues, ['bad_phone', 'unverified', 'no_map', 'no_photo', 'no_bio']);
  assert.equal(healthScore([h, { ...h, issues: ['no_photo'] }]), 50);
  assert.equal(healthScore([]), null);
});
