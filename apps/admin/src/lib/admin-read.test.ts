import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requireReadCount, requireReadData } from './admin-read.ts';

test('a successful empty list remains a legitimate empty state', () => {
  assert.deepEqual(requireReadData([], null), []);
});

test('a failed list read throws instead of becoming an empty list', () => {
  assert.throws(
    () => requireReadData(null, { message: 'permission denied: private detail' }),
    /Admin data could not be loaded/
  );
});

test('backend error details are not exposed in the thrown message', () => {
  assert.throws(
    () => requireReadData(null, { message: 'secret database diagnostic' }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.equal(error.message, 'Admin data could not be loaded. Please try again.');
      assert.equal(error.message.includes('secret database diagnostic'), false);
      return true;
    }
  );
});

test('a successful exact zero remains zero', () => {
  assert.equal(requireReadCount(0, null), 0);
});

test('a failed count read throws instead of becoming zero', () => {
  assert.throws(
    () => requireReadCount(null, { message: 'count query failed' }),
    /Admin data could not be loaded/
  );
});

test('a null exact count is not silently treated as zero', () => {
  assert.throws(() => requireReadCount(null, null), /Admin data could not be loaded/);
});
