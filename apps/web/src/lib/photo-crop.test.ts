import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampPan, clampZoom, cropScale, sourceRect } from './photo-crop.ts';

test('a centred, unzoomed landscape photo crops the middle square', () => {
  const r = sourceRect(800, 400, 280, { zoom: 1, x: 0, y: 0 });
  assert.equal(r.side, 400);
  assert.equal(r.sx, 200);
  assert.equal(r.sy, 0);
});

test('zooming in halves the visible side', () => {
  const r = sourceRect(400, 400, 280, { zoom: 2, x: 0, y: 0 });
  assert.equal(r.side, 200);
  assert.equal(r.sx, 100);
  assert.equal(r.sy, 100);
});

test('panning cannot reveal empty space', () => {
  const s = clampPan(400, 400, 280, { zoom: 1, x: 500, y: -500 });
  assert.deepEqual(s, { zoom: 1, x: 0, y: 0 });
  const z = clampPan(400, 400, 280, { zoom: 2, x: 9999, y: -9999 });
  assert.equal(z.x, 140);
  assert.equal(z.y, -140);
});

test('the saved square always lies inside the image', () => {
  for (const zoom of [1, 1.5, 3, 4]) {
    for (const x of [-1000, 0, 1000]) {
      for (const y of [-1000, 0, 1000]) {
        const r = sourceRect(1200, 900, 280, { zoom, x, y });
        assert.ok(r.sx >= -1e-6 && r.sy >= -1e-6, `origin inside for ${zoom},${x},${y}`);
        assert.ok(r.sx + r.side <= 1200 + 1e-6 && r.sy + r.side <= 900 + 1e-6, `far edge inside for ${zoom},${x},${y}`);
      }
    }
  }
});

test('zoom is bounded', () => {
  assert.equal(clampZoom(0.2), 1);
  assert.equal(clampZoom(9), 4);
  assert.equal(cropScale(100, 100, 100, 1), 1);
});
