import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showsVerifiedBadge } from './doctor-verification.ts';

test('verified and registration unchanged -> badge', () => {
  assert.equal(showsVerifiedBadge({ verification_status: 'verified', registration_unverified: false }), true);
});

test('registration changed -> no badge', () => {
  assert.equal(showsVerifiedBadge({ verification_status: 'verified', registration_unverified: true }), false);
});

test('pending, rejected, suspended -> no badge', () => {
  for (const s of ['pending', 'rejected', 'suspended']) {
    assert.equal(showsVerifiedBadge({ verification_status: s, registration_unverified: false }), false, s);
  }
});

test('missing or null fields fail closed', () => {
  assert.equal(showsVerifiedBadge({}), false);
  assert.equal(showsVerifiedBadge({ verification_status: 'verified' }), false);
  assert.equal(showsVerifiedBadge({ verification_status: 'verified', registration_unverified: null }), false);
  assert.equal(showsVerifiedBadge({ verification_status: null, registration_unverified: false }), false);
});

test('featured status is irrelevant to the badge', () => {
  const d = { verification_status: 'pending', registration_unverified: false, is_featured: true };
  assert.equal(showsVerifiedBadge(d), false);
});
