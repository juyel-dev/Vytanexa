/**
 * Pure state transitions for the admin autosave indicator.
 *
 * Rules (plan D19/D20, issue #250):
 * - A local edit is never treated as saved until the server confirms 2xx.
 * - A failed save keeps the unsaved flag set and exposes Retry.
 * - Edits made while a save is in flight are not marked saved by that request.
 */

export type SaveFailure =
  | { kind: 'http'; status: number }
  | { kind: 'network' };

export type AutosaveStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'failed';

export type AutosaveState = {
  status: AutosaveStatus;
  /** True while the current form values have not been confirmed saved. */
  dirty: boolean;
  /** Incremented on every local edit; detects edits made during an in-flight save. */
  revision: number;
  /** Revision captured when the in-flight request started, or null. */
  inflightRevision: number | null;
  savedAt: number | null;
  failure: SaveFailure | null;
};

export type SaveOutcome =
  | { ok: true; savedAt: number }
  | { ok: false; failure: SaveFailure };

export const initialAutosaveState: AutosaveState = {
  status: 'idle',
  dirty: false,
  revision: 0,
  inflightRevision: null,
  savedAt: null,
  failure: null,
};

/** Record a local edit. The unsaved flag stays set until a save really succeeds. */
export function markDirty(state: AutosaveState): AutosaveState {
  const revision = state.revision + 1;
  if (state.status === 'saving') {
    return { ...state, dirty: true, revision };
  }
  return { ...state, status: 'unsaved', dirty: true, revision, failure: null };
}

/**
 * Start a save. Normal autosave only saves when there are unsaved edits;
 * manual save / Retry can pass `force` when the form is clean.
 */
export function beginSave(
  state: AutosaveState,
  options: { force?: boolean } = {},
): AutosaveState {
  if (state.status === 'saving') return state;
  if (!state.dirty && !options.force) return state;
  return {
    ...state,
    status: 'saving',
    inflightRevision: state.revision,
    failure: null,
  };
}

/** Apply the HTTP result: only 2xx counts as saved. */
export function finishSave(state: AutosaveState, outcome: SaveOutcome): AutosaveState {
  if (state.inflightRevision === null) return state;
  if (!outcome.ok) {
    return {
      ...state,
      status: 'failed',
      inflightRevision: null,
      failure: outcome.failure,
    };
  }
  const hasNewerEdits = state.revision > state.inflightRevision;
  return {
    ...state,
    status: hasNewerEdits ? 'unsaved' : 'saved',
    dirty: hasNewerEdits,
    inflightRevision: null,
    savedAt: outcome.savedAt,
    failure: null,
  };
}

export function outcomeFromHttpStatus(status: number, savedAt: number): SaveOutcome {
  if (status >= 200 && status < 300) return { ok: true, savedAt };
  return { ok: false, failure: { kind: 'http', status } };
}

export function networkFailureOutcome(): SaveOutcome {
  return { ok: false, failure: { kind: 'network' } };
}

/**
 * Serializes async save tasks so autosave and manual Save/Publish PATCHes
 * can never overlap (audit P1 race): tasks run one at a time, in enqueue
 * order, and each task reads the latest form state when it starts — so a
 * slow autosave carrying older content can never land after (and overwrite)
 * a newer manual save. A rejected task does not break the chain.
 */
export function createSerialQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    enqueue<T>(task: () => Promise<T>): Promise<T> {
      const result = tail.then(task, task);
      tail = result.then(
        () => undefined,
        () => undefined,
      );
      return result;
    },
  };
}

export type SerialQueue = ReturnType<typeof createSerialQueue>;
