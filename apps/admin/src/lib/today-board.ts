/** Admin "today" board: pure rules for one visit's state and how old a confirmation is. */
export const STALE_DAYS = 90;
export const BOARD_FILTERS = ['all', 'off', 'late', 'stale'] as const;
export type BoardFilter = (typeof BOARD_FILTERS)[number];
export type BoardState = 'off' | 'late' | 'past' | 'now' | 'upcoming';

export function boardState(
  visit: { start_min: number; end_min: number; is_available: boolean },
  day: 'off' | 'late' | null,
  nowMin: number,
): BoardState {
  if (day === 'off' || !visit.is_available) return 'off';
  if (visit.end_min <= nowMin) return 'past';
  if (day === 'late') return 'late';
  return visit.start_min <= nowMin ? 'now' : 'upcoming';
}

export function isStale(confirmedAt: string | null, now = new Date()): boolean {
  return !confirmedAt || now.getTime() - new Date(confirmedAt).getTime() > STALE_DAYS * 86_400_000;
}

export function parseBoardFilter(value: unknown): BoardFilter {
  return (BOARD_FILTERS as readonly unknown[]).includes(value) ? (value as BoardFilter) : 'all';
}
