import assert from 'node:assert/strict';
import test from 'node:test';
import { toBadgeCount } from './admin-badge-count.ts';

test('a successful zero count remains visible as a real zero', () => {
  assert.equal(toBadgeCount(0, null), 0);
});

test('a successful count is preserved', () => {
  assert.equal(toBadgeCount(12, null), 12);
});

test('a query error is not converted into a false zero', () => {
  assert.equal(toBadgeCount(0, { code: 'PGRST000' }), null);
});

test('a missing count is unavailable', () => {
  assert.equal(toBadgeCount(null, null), null);
});
