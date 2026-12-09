import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodyLimitStatus } from './body-limit.ts';
import { LIMITS, exceedsShape, boundedJsonObject, tagList } from './validations/limits.ts';
import { customPageCreateSchema } from './validations/custom-pages.ts';
import { doctorCreateSchema } from './validations/doctors.ts';
import { articleCreateSchema } from './validations/articles.ts';

const h = (o: Record<string, string>) => new Headers(o);

test('body limit: oversize, malformed, chunked and normal requests', () => {
  assert.equal(bodyLimitStatus('POST', h({ 'content-length': String(LIMITS.bodyBytes + 1) }), LIMITS.bodyBytes), 413);
  assert.equal(bodyLimitStatus('POST', h({ 'content-length': String(LIMITS.bodyBytes) }), LIMITS.bodyBytes), null);
  assert.equal(bodyLimitStatus('PUT', h({ 'content-length': '-5' }), LIMITS.bodyBytes), 400);
  assert.equal(bodyLimitStatus('PATCH', h({ 'content-length': 'abc' }), LIMITS.bodyBytes), 400);
  assert.equal(bodyLimitStatus('POST', h({ 'transfer-encoding': 'chunked' }), LIMITS.bodyBytes), 411);
  assert.equal(bodyLimitStatus('DELETE', h({}), LIMITS.bodyBytes), null);
  assert.equal(bodyLimitStatus('GET', h({ 'content-length': '999999999' }), LIMITS.bodyBytes), null);
});

test('shape check is iterative: 100k-deep nesting is rejected without stack overflow', () => {
  let deep: unknown = 1;
  for (let i = 0; i < 100_000; i++) deep = [deep];
  assert.equal(exceedsShape(deep, LIMITS.blockDepth), true);
  assert.equal(exceedsShape({ a: [1, 2, { b: 3 }] }, LIMITS.blockDepth), false);
});

test('custom page: too many blocks, deep block, big block are rejected; a normal page passes', () => {
  const ok = { title: 'T', blocks: [{ type: 'text', body: 'hello' }, { type: 'report_form', fields: [{ a: 1 }] }] };
  assert.equal(customPageCreateSchema.safeParse(ok).success, true);
  assert.equal(customPageCreateSchema.safeParse({ title: 'T', blocks: Array.from({ length: LIMITS.customPageBlocks + 1 }, () => ({})) }).success, false);
  let deep: Record<string, unknown> = {};
  for (let i = 0; i < 50; i++) deep = { n: deep };
  assert.equal(customPageCreateSchema.safeParse({ title: 'T', blocks: [deep] }).success, false);
  assert.equal(customPageCreateSchema.safeParse({ title: 'T', blocks: [{ t: 'x'.repeat(LIMITS.blockBytes + 1) }] }).success, false);
});

test('huge arrays of invalid elements fail fast with a bounded result', () => {
  const big = Array.from({ length: 200_000 }, () => 5);
  const r = articleCreateSchema.safeParse({ tags: big });
  assert.equal(r.success, false);
  assert.ok(r.error.issues.length < 100, 'issue list stays small');
  assert.equal(tagList().safeParse(big).success, false);
});

test('doctor schema rejects oversized collections, accepts normal ones', () => {
  const base = { name_translations: { bn: 'ডা', en: '', hi: '' } } as Record<string, unknown>;
  const many = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`);
  const bad = doctorCreateSchema.safeParse({ ...base, expertise_tags: many(LIMITS.tags + 1) });
  assert.ok(bad.error?.issues.some((i) => i.path[0] === 'expertise_tags'));
  const good = doctorCreateSchema.safeParse({ ...base, expertise_tags: many(5), languages: ['bn', 'en'] });
  assert.ok(!good.error?.issues.some((i) => i.path[0] === 'expertise_tags' || i.path[0] === 'languages'));
});

test('bounded JSON object enforces size', () => {
  assert.equal(boundedJsonObject(100).safeParse({ a: 'x'.repeat(200) }).success, false);
  assert.equal(boundedJsonObject(100).safeParse({ a: 'x' }).success, true);
});
