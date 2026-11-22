import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReview, computeDiff, rowLabel, takeSnapshot } from './agent-review.ts';

const row = { id: '1', name: 'Dr A', slug: 'dr-a', phone: '9876543210', city: 'Cooch', updated_at: '2026-11-01T00:00:00Z', deleted_at: null };

test('rowLabel prefers name/title/question and trims', () => {
  assert.equal(rowLabel({ title: ' T ', slug: 's' }), 'T');
  assert.equal(rowLabel({ slug: 's' }), 's');
  assert.equal(rowLabel(null), null);
});

test('snapshot keeps only body keys that are columns', () => {
  const s = takeSnapshot(row, { city: 'X', chambers: [] }, 'doctor');
  assert.deepEqual(s.fields, { city: 'Cooch' });
  assert.equal(s.label, 'Dr A');
  assert.equal(s.updated_at, row.updated_at);
});

test('snapshot of personal entities masks contact data and drops the label', () => {
  const s = takeSnapshot({ ...row, name: 'Donor', phone: '9876543210' }, { phone: '1', name: 'n' }, 'blood_donor');
  assert.equal(s.label, null);
  assert.notEqual(s.fields.phone, '9876543210');
  assert.notEqual(s.fields.name, 'Donor');
});

test('computeDiff flags changes and unknown (non-column) fields', () => {
  const d = computeDiff({ city: 'Cooch', slug: 'a' }, { city: 'Cooch', slug: 'b', chambers: [1] }, 'doctor');
  assert.equal(d.find((r) => r.key === 'city')!.changed, false);
  assert.equal(d.find((r) => r.key === 'slug')!.changed, true);
  const c = d.find((r) => r.key === 'chambers')!;
  assert.equal(c.before_known, false);
  assert.equal(c.changed, true);
});

const base = { operation: 'doctors.update', method: 'PATCH' as const, body: { city: 'Siliguri' }, hasTarget: true };

test('review: untouched target is not stale and shows before/after', () => {
  const snap = takeSnapshot(row, base.body, 'doctor');
  const r = buildReview({ ...base, snapshot: snap, current: row });
  assert.equal(r.stale, false);
  assert.equal(r.kind, 'update');
  assert.deepEqual(r.diff.map((d) => [d.key, d.before, d.after]), [['city', 'Cooch', 'Siliguri']]);
});

test('review: edited after proposal (updated_at) is stale', () => {
  const snap = takeSnapshot(row, base.body, 'doctor');
  const r = buildReview({ ...base, snapshot: snap, current: { ...row, updated_at: '2026-11-02T00:00:00Z' } });
  assert.equal(r.stale, true);
});

test('review: changed field is stale and named even when updated_at is equal', () => {
  const snap = takeSnapshot(row, base.body, 'doctor');
  const r = buildReview({ ...base, snapshot: snap, current: { ...row, city: 'Dinhata' } });
  assert.equal(r.stale, true);
  assert.deepEqual(r.stale_keys, ['city']);
});

test('review: soft-deleted or missing target is stale + target_missing', () => {
  const snap = takeSnapshot(row, base.body, 'doctor');
  assert.equal(buildReview({ ...base, snapshot: snap, current: { ...row, deleted_at: 'x' } }).target_missing, true);
  const r = buildReview({ ...base, snapshot: snap, current: null });
  assert.equal(r.target_missing, true);
  assert.equal(r.stale, true);
});

test('review: create has no target and is never stale; delete has no diff', () => {
  const c = buildReview({ operation: 'polls.create', method: 'POST', body: { question: 'q' }, hasTarget: false, snapshot: null, current: null });
  assert.equal(c.kind, 'create');
  assert.equal(c.stale, false);
  assert.equal(c.diff[0]?.before_known, false);
  const d = buildReview({ operation: 'doctors.delete', method: 'DELETE', body: null, hasTarget: true, snapshot: takeSnapshot(row, null, 'doctor'), current: row });
  assert.equal(d.kind, 'delete');
  assert.equal(d.diff.length, 0);
  assert.equal(d.label, 'Dr A');
});

test('review: snapshot missing (older proposal) is not flagged stale', () => {
  assert.equal(buildReview({ ...base, snapshot: null, current: row }).stale, false);
});
