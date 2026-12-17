import test from 'node:test';
import assert from 'node:assert/strict';
import { canRecordOutcome, outcomeError, parseOutcome, parseWeeklySummary, replyParts, summaryIsEmpty, summaryTiles } from './lead-outcome.ts';

test('parseOutcome accepts only the three outcomes', () => {
  assert.equal(parseOutcome('came'), 'came');
  assert.equal(parseOutcome('no_show'), 'no_show');
  assert.equal(parseOutcome('not_interested'), 'not_interested');
  assert.equal(parseOutcome('sleepy'), null);
  assert.equal(parseOutcome(null), null);
});

test('outcome needs a contacted request', () => {
  assert.equal(canRecordOutcome('new'), false);
  assert.equal(canRecordOutcome('contacted'), true);
  assert.equal(canRecordOutcome('completed'), true);
  assert.equal(canRecordOutcome('spam'), false);
});

test('outcomeError maps database messages', () => {
  assert.equal(outcomeError({ message: 'not_contacted' }), 'notContacted');
  assert.equal(outcomeError({ message: 'lead_not_found' }), 'notFound');
  assert.equal(outcomeError({ message: 'not_authenticated' }), 'signedOut');
  assert.equal(outcomeError({ message: 'boom' }), 'generic');
  assert.equal(outcomeError(null), 'generic');
});

const base = { new_requests: 2, answered: 1, median_reply_minutes: 30, outcomes_recorded: 2, came: 1, total_requests: 3 };

test('parseWeeklySummary maps the row and tolerates nulls', () => {
  assert.deepEqual(parseWeeklySummary(base), { newRequests: 2, answered: 1, medianReplyMinutes: 30, outcomesRecorded: 2, came: 1, totalRequests: 3 });
  assert.equal(parseWeeklySummary(null), null);
  const s = parseWeeklySummary({ new_requests: null, answered: null, median_reply_minutes: null, outcomes_recorded: null, came: null, total_requests: null });
  assert.equal(s?.newRequests, 0);
  assert.equal(s?.medianReplyMinutes, null);
});

test('unknown numbers hide their tile instead of showing zero', () => {
  const full = parseWeeklySummary(base)!;
  assert.deepEqual(summaryTiles(full), ['newRequests', 'answered', 'reply', 'came']);
  assert.deepEqual(summaryTiles({ ...full, medianReplyMinutes: null }), ['newRequests', 'answered', 'came']);
  assert.deepEqual(summaryTiles({ ...full, outcomesRecorded: 0, came: 0 }), ['newRequests', 'answered', 'reply']);
  assert.deepEqual(summaryTiles({ ...full, medianReplyMinutes: null, outcomesRecorded: 0, came: 0 }), ['newRequests', 'answered']);
});

test('a doctor with no requests ever gets the empty state', () => {
  assert.equal(summaryIsEmpty(parseWeeklySummary({ ...base, total_requests: 0 })!), true);
  assert.equal(summaryIsEmpty(parseWeeklySummary(base)!), false);
});

test('replyParts picks a readable unit', () => {
  assert.deepEqual(replyParts(0), { value: 1, unit: 'min' });
  assert.deepEqual(replyParts(45), { value: 45, unit: 'min' });
  assert.deepEqual(replyParts(60), { value: 1, unit: 'h' });
  assert.deepEqual(replyParts(125), { value: 2, unit: 'h' });
  assert.deepEqual(replyParts(60 * 24), { value: 1, unit: 'd' });
  assert.deepEqual(replyParts(60 * 24 * 3), { value: 3, unit: 'd' });
});
