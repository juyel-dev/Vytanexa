import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countByCategory, filterByName, normalizeForSearch } from './specialties.ts';

test('countByCategory groups rows and leaves absent categories out (callers read 0)', () => {
  const counts = countByCategory([{ category_id: 'a' }, { category_id: 'b' }, { category_id: 'a' }]);
  assert.equal(counts.get('a'), 2);
  assert.equal(counts.get('b'), 1);
  assert.equal(counts.get('c') ?? 0, 0);
  assert.equal(countByCategory([]).size, 0);
});

const items = [
  { name: 'Cardiology', id: 1 },
  { name: 'হৃদরোগ বিশেষজ্ঞ', id: 2 },
  { name: 'नेत्र रोग', id: 3 },
  { name: 'Pediatrics', id: 4 },
];

test('empty or whitespace query keeps everything in the original order', () => {
  assert.deepEqual(filterByName(items, '').map((i) => i.id), [1, 2, 3, 4]);
  assert.deepEqual(filterByName(items, '   ').map((i) => i.id), [1, 2, 3, 4]);
});

test('matches case-insensitively and by substring', () => {
  assert.deepEqual(filterByName(items, 'CARDIO').map((i) => i.id), [1]);
  assert.deepEqual(filterByName(items, 'atric').map((i) => i.id), [4]);
});

test('works for Bengali and Hindi names', () => {
  assert.deepEqual(filterByName(items, 'হৃদ').map((i) => i.id), [2]);
  assert.deepEqual(filterByName(items, 'नेत्र').map((i) => i.id), [3]);
});

test('no match returns an empty list; regex characters are literal', () => {
  assert.deepEqual(filterByName(items, 'zzz'), []);
  assert.deepEqual(filterByName(items, '.*'), []);
});

test('normalizeForSearch collapses whitespace and width variants', () => {
  assert.equal(normalizeForSearch('  Eye   Care '), 'eye care');
  assert.equal(normalizeForSearch('ＥＮＴ'), 'ent');
});
