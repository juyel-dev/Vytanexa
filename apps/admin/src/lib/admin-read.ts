/**
 * Fail closed when an admin Server Component cannot read the data it needs.
 *
 * A successful empty result remains a valid empty state. Query failures and
 * unexpected null payloads are thrown so the dashboard route error boundary
 * can show its retry action instead of a misleading zero/empty state.
 */
const READ_FAILURE_MESSAGE = 'Admin data could not be loaded. Please try again.';

export function assertReadSucceeded(error: unknown): void {
  if (error !== null && error !== undefined) {
    // Do not expose PostgREST messages, SQL, table details, or other backend
    // diagnostics to the rendered UI.
    throw new Error(READ_FAILURE_MESSAGE);
  }
}

export function requireReadData<T>(data: T | null, error: unknown): T {
  assertReadSucceeded(error);
  if (data === null) throw new Error(READ_FAILURE_MESSAGE);
  return data;
}

export function requireReadCount(count: number | null, error: unknown): number {
  assertReadSucceeded(error);
  if (count === null) throw new Error(READ_FAILURE_MESSAGE);
  return count;
}
