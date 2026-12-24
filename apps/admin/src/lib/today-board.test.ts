import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boardState, isStale, parseBoardFilter } from './today-board.ts';

const visit = { start_min: 600, end_min: 720, is_available: true };

test('visit state', () => {
  assert.equal(boardState(visit, null, 500), 'upcoming');
  assert.equal(boardState(visit, null, 600), 'now');
  assert.equal(boardState(visit, null, 720), 'past');
  assert.equal(boardState(visit, 'late', 610), 'late');
  assert.equal(boardState(visit, 'off', 610), 'off');
  assert.equal(boardState({ ...visit, is_available: false }, null, 610), 'off');
});

test('confirmation age and filter parsing', () => {
  const now = new Date('2026-12-24T00:00:00Z');
  assert.equal(isStale(null, now), true);
  assert.equal(isStale('2026-12-01T00:00:00Z', now), false);
  assert.equal(isStale('2026-08-01T00:00:00Z', now), true);
  assert.equal(parseBoardFilter('late'), 'late');
  assert.equal(parseBoardFilter('x'), 'all');
});
