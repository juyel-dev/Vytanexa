/**
 * Stable row keys for the doctor chamber editor (issue #257).
 *
 * Existing chambers carry their DB `id`; brand-new rows get a client-only
 * `_clientKey` at creation time. Keying rows by either (instead of array
 * index) keeps DOM state — focus, the photos panel, uncontrolled bits —
 * attached to the right chamber when a middle row is removed or rows are
 * reordered. `_clientKey` never reaches the API: DoctorForm builds the
 * save payload field-by-field and does not include it.
 */

export type ChamberKeySource = {
  id?: string;
  _clientKey?: string;
};

let counter = 0;

export function newChamberClientKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  counter += 1;
  return `chamber-${Date.now()}-${counter}-${Math.floor(Math.random() * 1e9)}`;
}

/**
 * Resolve a row's React key: DB id first, then the client key assigned at
 * creation, then a caller-supplied fallback (only reached for rows that
 * somehow arrive with neither — the editor keeps those stable per index).
 */
export function chamberRowKey(ch: ChamberKeySource, fallback: string): string {
  return ch.id ?? ch._clientKey ?? fallback;
}
