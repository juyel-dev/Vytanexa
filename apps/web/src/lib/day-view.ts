/**
 * Patient day view: one day's visits across all of a doctor's chambers, in time order.
 * Pure functions over the rows of get_public_doctor_effective_schedule.
 */
import { addDays } from './ist-time.ts';

export type DayViewRow = {
  on_date: string;
  chamber_id: string;
  start_min: number;
  end_min: number;
  is_available: boolean;
};

export type VisitState = 'cancelled' | 'past' | 'now' | 'upcoming';

/** The page loads today plus 30 more days (one month of exceptions visible). */
export const DAY_VIEW_DAYS = 31;

export function lastDayKey(todayKey: string): string {
  return addDays(todayKey, DAY_VIEW_DAYS - 1);
}

/** Every selectable date, including today and the final day of the public window. */
export function dayKeysInView(todayKey: string): string[] {
  return Array.from({ length: DAY_VIEW_DAYS }, (_, offset) => addDays(todayKey, offset));
}

/** Keeps a picked date inside the loaded window (also after midnight moves "today"). */
export function clampDayKey(key: string, todayKey: string): string {
  if (key < todayKey) return todayKey;
  const last = lastDayKey(todayKey);
  return key > last ? last : key;
}

/** Move one day in the patient timeline without leaving its loaded 31-day window. */
export function shiftDayKey(key: string, direction: -1 | 1, todayKey: string): string {
  return clampDayKey(addDays(key, direction), todayKey);
}

export function visitsOn<T extends DayViewRow>(rows: T[], dateKey: string, chamberId: string | null): T[] {
  return rows
    .filter((r) => r.on_date === dateKey && (chamberId === null || r.chamber_id === chamberId))
    .sort((a, b) => a.start_min - b.start_min || a.end_min - b.end_min);
}

/** Based on the published timetable only; it does not mean the doctor has arrived. */
export function visitState(row: DayViewRow, now: { dateKey: string; minutes: number }): VisitState {
  if (!row.is_available) return 'cancelled';
  if (row.on_date > now.dateKey) return 'upcoming';
  if (row.on_date < now.dateKey || row.end_min <= now.minutes) return 'past';
  return row.start_min <= now.minutes ? 'now' : 'upcoming';
}
