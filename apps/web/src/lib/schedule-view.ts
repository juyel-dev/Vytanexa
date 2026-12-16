/**
 * Pure view rules for the doctor's one-day Schedule: which day is selected
 * (including across IST midnight) and how the chamber / time / status filters
 * combine. Kept free of React so every rule is unit-testable.
 */
import { addDays } from './ist-time.ts';
import type { DayItem, SessionStatus } from './doctor-schedule.ts';

export type StatusFilter = 'all' | 'live' | 'upcoming' | 'completed' | 'cancelled' | 'changed';

// ---------- selected day ----------

export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86_400_000);
}

/** Keep a date inside the navigable window [startKey, startKey + dayCount - 1]. */
export function clampDateKey(key: string, startKey: string, dayCount: number): string {
  const last = addDays(startKey, dayCount - 1);
  if (key < startKey) return startKey;
  if (key > last) return last;
  return key;
}

/**
 * The date to show. `selected === null` means the doctor has not chosen a date
 * (or went back to Today): the view follows the live IST date, so it moves
 * on its own when IST midnight passes. A deliberate selection is never
 * overridden by the clock.
 */
export function resolveSelectedKey(selected: string | null, liveToday: string, startKey: string, dayCount: number): string {
  return clampDateKey(selected ?? liveToday, startKey, dayCount);
}

/** Selection to store after the doctor navigates to `targetKey`: landing on Today re-enables following. */
export function selectionFor(targetKey: string, liveToday: string, startKey: string, dayCount: number): string | null {
  const key = clampDateKey(targetKey, startKey, dayCount);
  return key === liveToday ? null : key;
}

// ---------- filters ----------

export type DayFilters = {
  chamberId: string; // 'all' or a chamber id (hidden chambers included)
  timeMin: number | null; // minutes since midnight, or null for no time filter
  status: StatusFilter;
};

export const NO_FILTERS: DayFilters = { chamberId: 'all', timeMin: null, status: 'all' };

export function hasActiveFilters(f: DayFilters): boolean {
  return f.chamberId !== 'all' || f.timeMin !== null || f.status !== 'all';
}

export function statusMatches(item: DayItem, status: StatusFilter, kindOf: (item: DayItem) => SessionStatus['kind'], extraAllowed = true): boolean {
  if (status === 'all') return true;
  // An added session is only an "extra" (and so a change) on today; on later dates it is normal schedule.
  if (status === 'changed') return (item.source === 'added' && extraAllowed) || item.source === 'changed';
  const kind = kindOf(item);
  return status === 'live' ? kind === 'active' : kind === status;
}

export type FilteredDay = {
  /** Chamber + status filters applied, before the time rule. */
  filtered: DayItem[];
  /** The session active at the selected time, when there is one. */
  activeAtTime: DayItem | null;
  /** What the timeline renders. */
  visible: DayItem[];
};

/**
 * Product rule for a selected time: show the session active at that time;
 * otherwise only sessions that start later. Earlier / past sessions never
 * reappear in a time-filtered result, and cancelled sessions are never
 * "available" at a time.
 */
export function filterDayItems(items: DayItem[], f: DayFilters, kindOf: (item: DayItem) => SessionStatus['kind'], extraAllowed = true): FilteredDay {
  const filtered = items.filter((i) => (f.chamberId === 'all' || i.chamberId === f.chamberId) && statusMatches(i, f.status, kindOf, extraAllowed));
  if (f.timeMin === null) return { filtered, activeAtTime: null, visible: filtered };
  const t = f.timeMin;
  const activeAtTime = filtered.find((i) => !i.cancelled && i.startMin <= t && t < i.endMin) ?? null;
  const visible = activeAtTime ? [activeAtTime] : filtered.filter((i) => !i.cancelled && i.startMin > t);
  return { filtered, activeAtTime, visible };
}
