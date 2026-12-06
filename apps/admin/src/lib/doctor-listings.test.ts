import test from 'node:test';
import assert from 'node:assert/strict';
import { listingErrorFor, parseListingDecision } from './doctor-listings.ts';

test('approve needs a valid doctor slug', () => {
  assert.ok('error' in parseListingDecision({ decision: 'approve' }));
  assert.ok('error' in parseListingDecision({ decision: 'approve', doctorSlug: 'Bad Slug!' }));
  assert.deepEqual(parseListingDecision({ decision: 'approve', doctorSlug: ' Dr-A ', note: ' ok ' }), {
    decision: 'approve', doctorSlug: 'dr-a', note: 'ok',
  });
});
test('reject ignores the slug', () => {
  assert.deepEqual(parseListingDecision({ decision: 'reject', doctorSlug: 'x', note: '' }), {
    decision: 'reject', doctorSlug: null, note: null,
  });
});
test('rejects bad input', () => {
  assert.ok('error' in parseListingDecision(null));
  assert.ok('error' in parseListingDecision({ decision: 'nope' }));
  assert.ok('error' in parseListingDecision({ decision: 'reject', note: 'x'.repeat(501) }));
});
test('maps known database errors', () => {
  assert.equal(listingErrorFor('doctor_already_claimed')?.status, 409);
  assert.equal(listingErrorFor('boom'), null);
});
