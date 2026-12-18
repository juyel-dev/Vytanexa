export function toBadgeCount(count: number | null, error: unknown): number | null {
  if (error !== null && error !== undefined) return null;
  return typeof count === 'number' ? count : null;
}
