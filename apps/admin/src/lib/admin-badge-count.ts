/**
 * Badge counts must distinguish "zero pending" from "we could not read
 * the queue": a failed count becomes `null` (rendered as unavailable),
 * never a fake 0 that would tell an operator the queue is clear.
 */
export function toBadgeCount(count: number | null, error: unknown): number | null {
  if (error !== null && error !== undefined) return null;
  return typeof count === 'number' ? count : null;
}
