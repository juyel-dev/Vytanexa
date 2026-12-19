import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNudgeMode, summariseNudgeOutcomes } from './doctor-nudges-core.ts';

test('only nudge and digest are accepted', () => {
  assert.equal(parseNudgeMode('nudge'), 'nudge');
  assert.equal(parseNudgeMode('digest'), 'digest');
  assert.equal(parseNudgeMode('personal'), 'personal');
  for (const bad of [null, undefined, '', 'NUDGE', 'all', 'digest ']) {
    assert.throws(() => parseNudgeMode(bad), /invalid_mode/);
  }
});

test('summary counts each outcome kind once', () => {
  const s = summariseNudgeOutcomes('nudge', [
    { configured: true, sent: 2 },
    { configured: true, sent: 0 },
    { configured: false },
    { error: 'boom' },
    { alreadySent: true },
  ]);
  assert.deepEqual(s, { mode: 'nudge', created: 5, pushed: 1, pushNotConfigured: 1, failed: 2 });
});

test('an empty round is a clean zero', () => {
  assert.deepEqual(summariseNudgeOutcomes('digest', []), {
    mode: 'digest', created: 0, pushed: 0, pushNotConfigured: 0, failed: 0,
  });
});
