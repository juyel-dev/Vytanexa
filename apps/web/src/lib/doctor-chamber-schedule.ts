import type { Day } from './doctor-edit.ts';

/** Pure schedule helpers for the Chambers screen: group identical timings and name the closed days. */

export const DAY_ORDER: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export type Slot = { day: Day; open: string; close: string };
export type ScheduleRow = { days: Day[]; open: string | null; close: string | null };

/** "17:00" -> "5:00 PM". Anything that is not a clock value is returned unchanged. */
export function formatClock(value: string): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return value;
  const hours = Number(match[1]);
  if (hours > 23) return value;
  return (hours % 12 || 12) + ':' + match[2] + (hours >= 12 ? ' PM' : ' AM');
}

/**
 * One row per distinct opening time, listing every day it applies to, then one row for the days with no timing.
 * A day with two sessions appears in two rows. Returns [] when no timing is set at all.
 */
export function scheduleRows(schedule: Slot[] | null | undefined): ScheduleRow[] {
  if (!schedule || schedule.length === 0) return [];
  const byTime = new Map<string, Set<Day>>();
  for (const slot of schedule) {
    const key = slot.open + '|' + slot.close;
    if (!byTime.has(key)) byTime.set(key, new Set());
    byTime.get(key)!.add(slot.day);
  }
  const rows: ScheduleRow[] = [...byTime.entries()].map(([key, days]) => {
    const split = key.split('|');
    return { days: DAY_ORDER.filter((d) => days.has(d)), open: split[0] ?? null, close: split[1] ?? null };
  });
  const firstDay = (row: ScheduleRow) => (row.days[0] ? DAY_ORDER.indexOf(row.days[0]) : 99);
  rows.sort((a, b) => firstDay(a) - firstDay(b) || (a.open ?? '').localeCompare(b.open ?? ''));
  const open = new Set(schedule.map((s) => s.day));
  const closed = DAY_ORDER.filter((d) => !open.has(d));
  if (closed.length) rows.push({ days: closed, open: null, close: null });
  return rows;
}

/** Splits sorted days into runs of consecutive days; a run of three or more is shown as "first to last". */
export function dayRuns(days: Day[]): Day[][] {
  const runs: Day[][] = [];
  for (const day of days) {
    const last = runs[runs.length - 1];
    const lastDay = last?.[last.length - 1];
    if (last && lastDay && DAY_ORDER.indexOf(day) === DAY_ORDER.indexOf(lastDay) + 1) last.push(day);
    else runs.push([day]);
  }
  return runs;
}
