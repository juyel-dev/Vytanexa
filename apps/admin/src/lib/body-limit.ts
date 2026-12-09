/**
 * Pre-parse request-body guard for admin/agent mutation routes (#213).
 * Pure so it is unit-testable; src/middleware.ts applies it.
 * Returns the status to reject with, or null to let the request through.
 */
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function bodyLimitStatus(method: string, headers: Headers, maxBytes: number): 411 | 413 | 400 | null {
  if (!MUTATING.has(method.toUpperCase())) return null;
  const len = headers.get('content-length');
  if (len !== null) {
    if (!/^\d{1,12}$/.test(len.trim())) return 400;
    return Number(len) > maxBytes ? 413 : null;
  }
  // No length: only a streamed (chunked) body is a problem; bodiless DELETEs are fine.
  return headers.get('transfer-encoding')?.toLowerCase().includes('chunked') ? 411 : null;
}
