import test from 'node:test';
import assert from 'node:assert/strict';
import { formatAddress } from './address-format.ts';

test('appends the area when the line does not mention it', () => {
  assert.equal(formatAddress('Rajbari Road', 'Cooch Behar'), 'Rajbari Road, Cooch Behar');
});
test('does not repeat an area the doctor already typed', () => {
  assert.equal(formatAddress('Rajbari Road, Cooch Behar', 'Cooch Behar'), 'Rajbari Road, Cooch Behar');
  assert.equal(formatAddress('Station Road, cooch behar', 'Cooch Behar'), 'Station Road, cooch behar');
});
test('collapses repeated parts and stray spacing/commas', () => {
  assert.equal(formatAddress('  Main  Road ,, Dinhata , Dinhata ', ''), 'Main Road, Dinhata');
});
test('handles newlines, empty values and null', () => {
  assert.equal(formatAddress('Near bus stand\nDinhata', 'Dinhata'), 'Near bus stand, Dinhata');
  assert.equal(formatAddress('', ''), '');
  assert.equal(formatAddress(null, undefined), '');
  assert.equal(formatAddress(undefined, 'Cooch Behar'), 'Cooch Behar');
});
test('keeps the order of first appearance', () => {
  assert.equal(formatAddress('B, A, B', 'A'), 'B, A');
});
test('does not add the area when it is already part of a longer phrase', () => {
  assert.equal(formatAddress('near bus stand Dinhata', 'Dinhata'), 'near bus stand Dinhata');
});
