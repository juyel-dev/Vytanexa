'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  beginSave,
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

  const runSave = useCallback(
    async (options?: { force?: boolean }): Promise<SaveOutcome | null> => {
      if (!enabledRef.current) return null;
      const started = beginSave(stateRef.current, options);
      if (started === stateRef.current) return null;
      const savedSignature = signatureRef.current;
      update(started);
      const outcome = await saveRef.current();
      if (outcome.ok) lastSavedSignatureRef.current = savedSignature;
      update(finishSave(stateRef.current, outcome));
      return outcome;
    },
    [update],
  );

  const retry = useCallback(() => runSave({ force: true }), [runSave]);

  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => {
      void runSave();
    }, intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs, runSave]);

  return { state, runSave, retry };
}
