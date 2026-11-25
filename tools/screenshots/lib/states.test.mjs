import test from 'node:test';
import assert from 'node:assert/strict';
import { selectScenarios } from './states.mjs';

const sc = [{ id: 'a', route: '/', steps: [{ click: 'x' }] }, { id: 'b', route: '/x', steps: [{ wait: 1 }] }];
test('empty / none selects nothing', () => { assert.deepEqual(selectScenarios(sc, '').selected, []); assert.deepEqual(selectScenarios(sc, 'none').selected, []); });
test('all and ids', () => { assert.equal(selectScenarios(sc, 'all').selected.length, 2); assert.deepEqual(selectScenarios(sc, 'b').selected.map((s) => s.id), ['b']); });
test('unknown id is an error, never all', () => { const r = selectScenarios(sc, 'zzz'); assert.equal(r.selected.length, 0); assert.ok(r.errors[0].includes('unknown state')); });
test('unsupported step kinds are rejected', () => { assert.ok(selectScenarios([{ id: 'c', route: '/', steps: [{ submit: 'form' }] }], 'all').errors.length); });
