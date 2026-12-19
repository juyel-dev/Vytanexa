import test from 'node:test';
import assert from 'node:assert/strict';
import { chamberRowKey, newChamberClientKey } from './chamber-keys.ts';

test('generated client keys are unique', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 1000; i++) seen.add(newChamberClientKey());
  assert.equal(seen.size, 1000);
});

test('an existing chamber row keys by its DB id', () => {
  assert.equal(chamberRowKey({ id: 'db-123' }, 'fallback'), 'db-123');
});

test('a new chamber row keys by its client key', () => {
  assert.equal(chamberRowKey({ _clientKey: 'client-1' }, 'fallback'), 'client-1');
});

test('DB id wins when both are present', () => {
  assert.equal(chamberRowKey({ id: 'db-1', _clientKey: 'client-1' }, 'fallback'), 'db-1');
});

test('rows with neither id nor client key use the fallback', () => {
  assert.equal(chamberRowKey({}, 'fallback-2'), 'fallback-2');
});

test('removing the middle row keeps the surviving rows on their own keys', () => {
  const rows = [
    { id: 'a' },
    { _clientKey: 'new-b' },
    { id: 'c' },
  ];
  const keysBefore = rows.map((r, i) => chamberRowKey(r, `idx-${i}`));
  const afterRemoval = [rows[0], rows[2]]
    .filter((r): r is NonNullable<typeof r> => r !== undefined)
    .map((r, i) => chamberRowKey(r, `idx-${i}`));
  assert.deepEqual(keysBefore, ['a', 'new-b', 'c']);
  // With index keys, row "c" would have inherited row b's DOM state (key 1);
  // with stable keys it keeps its own.
  assert.deepEqual(afterRemoval, ['a', 'c']);
});
