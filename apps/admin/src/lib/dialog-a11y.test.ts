import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acquireScrollLock,
  isTopDialog,
  nextFocusIndex,
  pushDialog,
  releaseScrollLock,
  removeDialog,
  scrollLockCount,
} from './dialog-a11y.ts';

test('Tab wraps from the last focusable element back to the first', () => {
  assert.equal(nextFocusIndex(2, false, 3), 0);
});

test('Shift+Tab wraps from the first focusable element to the last', () => {
  assert.equal(nextFocusIndex(0, true, 3), 2);
});

test('Tab in the middle is left to the browser', () => {
  assert.equal(nextFocusIndex(1, false, 3), null);
  assert.equal(nextFocusIndex(1, true, 3), null);
});

test('focus starting outside the dialog is pulled to an edge', () => {
  assert.equal(nextFocusIndex(-1, false, 3), 0);
  assert.equal(nextFocusIndex(-1, true, 3), 2);
});

test('a single focusable element traps Tab onto itself', () => {
  assert.equal(nextFocusIndex(0, false, 1), 0);
  assert.equal(nextFocusIndex(0, true, 1), 0);
});

test('no focusable elements means nothing to trap', () => {
  assert.equal(nextFocusIndex(-1, false, 0), null);
  assert.equal(nextFocusIndex(0, true, 0), null);
});

test('only the most recently pushed dialog is on top', () => {
  const a = Symbol('a');
  const b = Symbol('b');
  pushDialog(a);
  assert.equal(isTopDialog(a), true);
  pushDialog(b);
  assert.equal(isTopDialog(b), true);
  assert.equal(isTopDialog(a), false);

  removeDialog(b);
  assert.equal(isTopDialog(a), true);
  removeDialog(a);
  assert.equal(isTopDialog(a), false);
});

test('removing a dialog that was never pushed is a no-op', () => {
  const a = Symbol('a');
  removeDialog(a);
  assert.equal(isTopDialog(a), false);
});

test('scroll lock is ref-counted and never goes negative', () => {
  const before = scrollLockCount();
  acquireScrollLock();
  acquireScrollLock();
  assert.equal(scrollLockCount(), before + 2);
  releaseScrollLock();
  assert.equal(scrollLockCount(), before + 1);
  releaseScrollLock();
  releaseScrollLock();
  assert.equal(scrollLockCount(), before);
});
