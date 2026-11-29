import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  backoffMs,
  beginVisit,
  initialNudgeState,
  isDue,
  isNewVisit,
  parseNudgeState,
  recordLater,
  stateFromLegacyDismissal,
  VISIT_GAP_MS,
} from './install-nudge.ts';

const DAY = 24 * 60 * 60 * 1000;
const visit = (s = initialNudgeState()) => beginVisit(s);

test('visit 1: due only after 3 minutes of active use', () => {
  const s = visit();
  assert.equal(isDue(s, 0, 179), false);
  assert.equal(isDue(s, 0, 180), true);
});

test('no visit begun yet: never due', () => {
  assert.equal(isDue(initialNudgeState(), 0, 9999), false);
});

test('visit 2 is due after 2 minutes, even right after a decline in visit 1', () => {
  let s = visit();
  s = recordLater(s, 1000); // Later in visit 1
  assert.equal(isDue(s, 2000, 9999), false); // same visit: quiet
  s = visit(s); // visit 2
  assert.equal(isDue(s, 3000, 119), false);
  assert.equal(isDue(s, 3000, 120), true);
});

test('a visit-2 prompt that was never answered still offers on visit 2 if visit 1 was never declined', () => {
  const s = visit(visit());
  assert.equal(isDue(s, 0, 120), true);
});

test('backoff after the 2nd decline: 1, 2, 3 days then 7 days forever', () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7, 20].map((n) => backoffMs(n) / DAY), [1, 2, 3, 7, 7, 7, 7]);
});

test('from the 2nd decline on a new visit is not enough: the backoff must also pass', () => {
  let s = visit();
  s = recordLater(s, 0); // visit 1
  s = visit(s);
  const t0 = 10_000;
  s = recordLater(s, t0); // visit 2 -> 2 declines, wait 1 day
  s = visit(s); // visit 3 shortly after
  assert.equal(isDue(s, t0 + DAY - 1, 9999), false);
  assert.equal(isDue(s, t0 + DAY, 120), true);
  assert.equal(isDue(s, t0 + DAY, 119), false);
});

test('walks the whole schedule 1d, 2d, 3d, 7d, 7d', () => {
  let s = visit();
  let now = 0;
  s = recordLater(s, now);
  s = visit(s);
  s = recordLater(s, now);
  const waits: number[] = [];
  for (let i = 0; i < 5; i++) {
    s = visit(s);
    const wait = backoffMs(s.laters);
    assert.equal(isDue(s, now + wait - 1, 500), false);
    assert.equal(isDue(s, now + wait, 500), true);
    waits.push(wait / DAY);
    now += wait;
    s = recordLater(s, now);
  }
  assert.deepEqual(waits, [1, 2, 3, 7, 7]);
});

test('never gives up: still due after 100 declines, at most weekly', () => {
  let s = visit();
  for (let i = 0; i < 100; i++) s = recordLater(visit(s), 0);
  s = visit(s);
  assert.equal(backoffMs(s.laters), 7 * DAY);
  assert.equal(isDue(s, 7 * DAY, 120), true);
  assert.equal(isDue(s, 7 * DAY - 1, 120), false);
});

test('visit detection: new browser session or a long absence', () => {
  assert.equal(isNewVisit(false, 0), true);
  assert.equal(isNewVisit(true, 1000), false);
  assert.equal(isNewVisit(true, VISIT_GAP_MS), false);
  assert.equal(isNewVisit(true, VISIT_GAP_MS + 1), true);
});

test('state parsing rejects garbage and round-trips valid state', () => {
  const s = recordLater(visit(), 5);
  assert.deepEqual(parseNudgeState(JSON.stringify(s)), s);
  assert.equal(parseNudgeState(null), null);
  assert.equal(parseNudgeState('nope'), null);
  assert.equal(parseNudgeState(JSON.stringify({ visits: -1, laters: 0, lastLaterAt: null, lastLaterVisit: 0 })), null);
  assert.equal(parseNudgeState(JSON.stringify({ visits: 1 })), null);
});

test('legacy "dismissed forever" users get their first ribbon a day later', () => {
  const now = 1_000_000;
  let s = stateFromLegacyDismissal(now);
  s = visit(s);
  assert.equal(isDue(s, now + DAY - 1, 999), false);
  assert.equal(isDue(s, now + DAY, 120), true);
});
