'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  beginSave,
  createSerialQueue,
  finishSave,
  initialAutosaveState,
  markDirty,
  networkFailureOutcome,
  outcomeFromHttpStatus,
  type AutosaveState,
  type SaveOutcome,
} from './autosave-state';

export type AutosaveRequest = () => Promise<SaveOutcome>;

/** PATCH JSON and convert every failure mode into a save outcome. */
export async function patchAutosave(url: string, payload: unknown): Promise<SaveOutcome> {
  try {
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return outcomeFromHttpStatus(res.status, Date.now());
  } catch {
    return networkFailureOutcome();
  }
}

/**
 * Watches a payload signature for local edits and PATCHes them after
 * `intervalMs`, and on demand (manual save / Retry). The actual request is
 * always the latest `save` callback, so autosave and manual save share the
 * same payload builder and endpoint.
 *
 * Every save — autosave tick, Retry, manual draft save, and publish via
 * `enqueueSave` — goes through one serial queue (audit P1): requests never
 * overlap, and a queued task builds its payload from the latest form state
 * when it starts, so a slow autosave response can never land after and
 * overwrite a newer manual save. Calling `runSave` while a save is in
 * flight queues behind it instead of silently doing nothing.
 */
export function useAutosave({
  enabled,
  signature,
  save,
  intervalMs = 30000,
}: {
  enabled: boolean;
  signature: string;
  save: AutosaveRequest;
  intervalMs?: number;
}) {
  const [state, setState] = useState<AutosaveState>(initialAutosaveState);
  const stateRef = useRef(state);
  const signatureRef = useRef(signature);
  const saveRef = useRef(save);
  const enabledRef = useRef(enabled);
  const lastSavedSignatureRef = useRef(signature);
  const queueRef = useRef(createSerialQueue());
  const lastOutcomeRef = useRef<SaveOutcome | null>(null);
  // The exact task (autosave draft, manual save, or publish) that failed
  // most recently, so Retry replays *that* operation instead of always
  // falling back to a plain draft autosave (audit residual P2).
  const lastFailedTaskRef = useRef<AutosaveRequest | null>(null);

  const update = useCallback((next: AutosaveState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  signatureRef.current = signature;
  saveRef.current = save;
  enabledRef.current = enabled;

  useEffect(() => {
    if (signature === lastSavedSignatureRef.current) return;
    update(markDirty(stateRef.current));
  }, [signature, update]);

  const schedule = useCallback(
    (task: AutosaveRequest, force: boolean): Promise<SaveOutcome | null> => {
      return queueRef.current.enqueue(async (): Promise<SaveOutcome | null> => {
        const started = beginSave(stateRef.current, { force });
        if (started === stateRef.current) return lastOutcomeRef.current;
        const savedSignature = signatureRef.current;
        update(started);
        let outcome: SaveOutcome;
        try {
          outcome = await task();
        } catch {
          outcome = networkFailureOutcome();
        }
        lastOutcomeRef.current = outcome;
        lastFailedTaskRef.current = outcome.ok ? null : task;
        if (outcome.ok) lastSavedSignatureRef.current = savedSignature;
        update(finishSave(stateRef.current, outcome));
        return outcome;
      });
    },
    [update],
  );

  const runSave = useCallback(
    async (options?: { force?: boolean }): Promise<SaveOutcome | null> => {
      if (!enabledRef.current) return null;
      return schedule(() => saveRef.current(), options?.force ?? false);
    },
    [schedule],
  );

  /**
   * Serialize a caller-built save (e.g. publish, whose payload differs from
   * the autosave payload) behind any in-flight autosave. Unlike `runSave`
   * this is not gated by `enabled`, so create-mode manual submit can use it
   * too. The task runs with the latest form state when its turn comes.
   */
  const enqueueSave = useCallback(
    (task: AutosaveRequest): Promise<SaveOutcome | null> => schedule(task, true),
    [schedule],
  );

  const retry = useCallback(() => {
    const failedTask = lastFailedTaskRef.current;
    return failedTask ? schedule(failedTask, true) : runSave({ force: true });
  }, [runSave, schedule]);

  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => {
      void runSave();
    }, intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs, runSave]);

  return { state, runSave, retry, enqueueSave };
}
