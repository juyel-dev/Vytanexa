import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayEditChamberOptions, defaultDayChamberId, withExistingChamber } from './day-change-chambers.ts';

const chambers = {
  A: { name: 'Chamber A', active: false },
  B: { name: 'Chamber B', active: true },
};

test('one-day options include hidden chambers', () => {
  const options = dayEditChamberOptions(chambers);
  assert.deepEqual(options.map((o) => o.id), ['B', 'A']);
  assert.equal(options.find((o) => o.id === 'A')?.active, false);
});

test('editing a visit in a hidden chamber preserves that chamber by default', () => {
  const options = dayEditChamberOptions(chambers);
  assert.equal(defaultDayChamberId('A', options), 'A');
});

test('an extra visit defaults to an active chamber but can target a hidden one', () => {
  const options = dayEditChamberOptions(chambers);
  assert.equal(defaultDayChamberId(null, options), 'B');
  assert.ok(options.some((o) => o.id === 'A'));
});

test('extra visit still works when every chamber is hidden', () => {
  const options = dayEditChamberOptions({ A: { name: 'A', active: false } });
  assert.equal(defaultDayChamberId(null, options), 'A');
});

test('no chambers yields no default', () => {
  assert.equal(defaultDayChamberId(null, []), '');
});

test('an existing chamber missing from the list is kept selectable, never replaced', () => {
  const options = withExistingChamber(dayEditChamberOptions({ B: chambers.B }), 'A');
  assert.ok(options.some((o) => o.id === 'A'));
  assert.equal(defaultDayChamberId('A', options), 'A');
});
