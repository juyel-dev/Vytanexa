import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beginSave,
  createSerialQueue,
  finishSave,
  initialAutosaveState,
  markDirty,
  networkFailureOutcome,
  outcomeFromHttpStatus,
} from './autosave-state.ts';

test('a clean save after an edit moves unsaved -> saving -> saved with a timestamp', () => {
  const edited = markDirty(initialAutosaveState);
  assert.equal(edited.status, 'unsaved');
  assert.equal(edited.dirty, true);

  const saving = beginSave(edited);
  assert.equal(saving.status, 'saving');
  assert.equal(saving.dirty, true);
  assert.equal(saving.inflightRevision, edited.revision);

  const saved = finishSave(saving, outcomeFromHttpStatus(200, 1000));
  assert.equal(saved.status, 'saved');
  assert.equal(saved.dirty, false);
  assert.equal(saved.savedAt, 1000);
  assert.equal(saved.failure, null);
});

test('4xx keeps the unsaved flag and records the HTTP status', () => {
  for (const status of [400, 401, 403, 409]) {
    const saving = beginSave(markDirty(initialAutosaveState));
    const failed = finishSave(saving, outcomeFromHttpStatus(status, 2000));
    assert.equal(failed.status, 'failed');
    assert.equal(failed.dirty, true);
    assert.deepEqual(failed.failure, { kind: 'http', status });
    assert.equal(failed.savedAt, null);
  }
});

test('5xx keeps the unsaved flag and records the HTTP status', () => {
  const saving = beginSave(markDirty(initialAutosaveState));
  const failed = finishSave(saving, outcomeFromHttpStatus(500, 3000));
  assert.equal(failed.status, 'failed');
  assert.equal(failed.dirty, true);
  assert.deepEqual(failed.failure, { kind: 'http', status: 500 });
});

test('a network error keeps the unsaved flag and reports a network failure', () => {
  const saving = beginSave(markDirty(initialAutosaveState));
  const failed = finishSave(saving, networkFailureOutcome());
  assert.equal(failed.status, 'failed');
  assert.equal(failed.dirty, true);
  assert.deepEqual(failed.failure, { kind: 'network' });
});

test('retry after a failure can start again and succeed without clearing edits early', () => {
  const saving = beginSave(markDirty(initialAutosaveState));
  const failed = finishSave(saving, outcomeFromHttpStatus(500, 4000));

  const retrying = beginSave(failed);
  assert.equal(retrying.status, 'saving');
  assert.equal(retrying.dirty, true);
  assert.equal(retrying.failure, null);

  const saved = finishSave(retrying, outcomeFromHttpStatus(201, 5000));
  assert.equal(saved.status, 'saved');
  assert.equal(saved.dirty, false);
  assert.equal(saved.savedAt, 5000);
});

test('edits made while a save is in flight stay unsaved after that save succeeds', () => {
  const firstEdit = markDirty(initialAutosaveState);
  const saving = beginSave(firstEdit);
  const newerEdit = markDirty(saving);

  assert.equal(newerEdit.status, 'saving');
  assert.equal(newerEdit.revision, firstEdit.revision + 1);

  const result = finishSave(newerEdit, outcomeFromHttpStatus(200, 6000));
  assert.equal(result.status, 'unsaved');
  assert.equal(result.dirty, true);
  assert.equal(result.savedAt, 6000);

  const nextSave = finishSave(beginSave(result), outcomeFromHttpStatus(200, 7000));
  assert.equal(nextSave.status, 'saved');
  assert.equal(nextSave.dirty, false);
});

test('beginSave ignores clean state unless forced, and finishSave ignores requests that never started', () => {
  assert.equal(beginSave(initialAutosaveState), initialAutosaveState);
  const forced = beginSave(initialAutosaveState, { force: true });
  assert.equal(forced.status, 'saving');
  assert.equal(forced.dirty, false);

  const untouched = finishSave(initialAutosaveState, outcomeFromHttpStatus(200, 8000));
  assert.equal(untouched, initialAutosaveState);
});

test('a redirect or non-2xx status is never treated as saved', () => {
  const saving = beginSave(markDirty(initialAutosaveState));
  const failed = finishSave(saving, outcomeFromHttpStatus(302, 9000));
  assert.equal(failed.status, 'failed');
  assert.equal(failed.dirty, true);
});

test('serial queue runs tasks one at a time in enqueue order, even when later tasks are faster', async () => {
  const queue = createSerialQueue();
  const order: string[] = [];
  const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

  const first = queue.enqueue(async () => {
    await delay(30);
    order.push('first');
    return 'first-result';
  });
  const second = queue.enqueue(async () => {
    order.push('second');
    return 'second-result';
  });

  assert.equal(await first, 'first-result');
  assert.equal(await second, 'second-result');
  assert.deepEqual(order, ['first', 'second']);
});

test('serial queue keeps running later tasks after a task rejects', async () => {
  const queue = createSerialQueue();
  const failing = queue.enqueue(async () => {
    throw new Error('boom');
  });
  const after = queue.enqueue(async () => 'recovered');

  await assert.rejects(failing, /boom/);
  assert.equal(await after, 'recovered');
});

test('a queued task reads state at execution time, not enqueue time (stale-write guard)', async () => {
  const queue = createSerialQueue();
  let latest = 'v1-old-autosave';
  const seenAtExecution: string[] = [];
  const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

  const autosaveTask = queue.enqueue(async () => {
    await delay(20);
  });
  const manualTask = queue.enqueue(async () => {
    seenAtExecution.push(latest);
    return latest;
  });
  // User edits while the autosave is still in flight; the manual publish
  // queued behind it must carry the newer content, not the old snapshot.
  latest = 'v2-after-edit';

  await autosaveTask;
  assert.equal(await manualTask, 'v2-after-edit');
  assert.deepEqual(seenAtExecution, ['v2-after-edit']);
});
