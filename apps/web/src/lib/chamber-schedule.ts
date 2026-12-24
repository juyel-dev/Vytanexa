/**
 * Chamber Schedule Logic — VYTANEXA-BLUEPRINT.md § S07 Tab 2 "Schedule
 * Grouping Algorithm (Reference)". Pure functions, no I/O — easy to
 * reason about and reuse (also needed by S06's "আজ উপলব্ধ" availability
 * chip once that's wired to real chamber data).
 *
 * Day labels and the "closed" suffix are injected by the caller
 * (resolved from `common.day`/`common.closedSuffix` via `useT()`) rather
 * than hardcoded here, so this stays a pure, environment-agnostic module
 * — it has no way to call a hook itself. Defaults to Bengali labels so
 * any caller that hasn't been updated yet keeps working unchanged.
 */

import { istNow, parseHHMM, weekdayKey } from './ist-time.ts';
import { formatClock } from './doctor-chamber-schedule.ts';

export type ScheduleEntry = { day: string; open: string; close: string };

const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DEFAULT_DAY_LABELS: Record<string, string> = {
  sat: 'শনি',
  sun: 'রবি',
  mon: 'সোম',
  tue: 'মঙ্গল',
  wed: 'বুধ',
  thu: 'বৃহঃ',
  fri: 'শুক্র',
};
const DEFAULT_CLOSED_SUFFIX = 'বন্ধ';

export type TimeRange = { open: string; close: string };
export type GroupedSchedule = {
  days: string[];
  daysLabel: string;
  /** All sessions of these days, earliest first. */
  ranges: TimeRange[];
  /** First session's open / last session's close (kept for older callers). */
  open: string;
  close: string;
};

/** "10:00 AM – 1:00 PM, 5:00 PM – 8:00 PM" — 12-hour, matching the status pill. */
export function formatRanges(ranges: TimeRange[]): string {
  return ranges.map((r) => `${formatClock(r.open)} – ${formatClock(r.close)}`).join(', ');
}

/**
 * Groups days whose sessions are identical. A day can hold several sessions
 * (a morning and an evening chamber); none are dropped.
 */
export function groupSchedule(
  schedule: ScheduleEntry[],
  dayLabels: Record<string, string> = DEFAULT_DAY_LABELS
): GroupedSchedule[] {
  const byRanges = new Map<string, { days: string[]; ranges: TimeRange[] }>();
  for (const day of DAY_ORDER) {
    const ranges = schedule
      .filter((s) => s.day === day)
      .map((s) => ({ open: s.open, close: s.close }))
      .sort((a, b) => a.open.localeCompare(b.open));
    if (ranges.length === 0) continue;
    const key = ranges.map((r) => `${r.open}-${r.close}`).join('|');
    const g = byRanges.get(key) ?? { days: [], ranges };
    g.days.push(day);
    byRanges.set(key, g);
  }

  return Array.from(byRanges.values()).map(({ days, ranges }) => ({
    days,
    daysLabel: days.map((d) => dayLabels[d]).join(', '),
    ranges,
    open: ranges[0]!.open,
    close: ranges[ranges.length - 1]!.close,
  }));
}

export function getClosedDaysLabel(
  schedule: ScheduleEntry[],
  dayLabels: Record<string, string> = DEFAULT_DAY_LABELS,
  closedSuffix: string = DEFAULT_CLOSED_SUFFIX
): string | null {
  const openDays = new Set(schedule.map((s) => s.day));
  const closedDays = DAY_ORDER.filter((d) => !openDays.has(d));
  if (closedDays.length === 0) return null;
  return closedDays.map((d) => dayLabels[d]).join(', ') + ' ' + closedSuffix;
}

export type ChamberStatus =
  | { status: 'open_now'; closesAt: string }
  | { status: 'opens_later'; opensAt: string }
  | { status: 'closed'; nextOpenDay: string | null };

/** Live open/closed status, evaluated in IST and across every session of the day. */
export function getChamberStatus(
  schedule: ScheduleEntry[],
  now: Date = new Date(),
  dayLabels: Record<string, string> = DEFAULT_DAY_LABELS
): ChamberStatus {
  const cur = istNow(now);
  const todayKey = weekdayKey(cur.weekday);

  const today = schedule
    .filter((s) => s.day === todayKey)
    .map((s) => ({ open: parseHHMM(s.open), close: parseHHMM(s.close), openText: s.open, closeText: s.close }))
    .filter((s): s is { open: number; close: number; openText: string; closeText: string } => s.open != null && s.close != null)
    .sort((a, b) => a.open - b.open);

  const running = today.find((s) => cur.minutes >= s.open && cur.minutes < s.close);
  if (running) return { status: 'open_now', closesAt: running.closeText };

  const later = today.find((s) => s.open > cur.minutes);
  if (later) return { status: 'opens_later', opensAt: later.openText };

  for (let i = 1; i <= 7; i++) {
    const key = weekdayKey(((cur.weekday - 1 + i) % 7) + 1);
    if (schedule.some((s) => s.day === key)) {
      return { status: 'closed', nextOpenDay: dayLabels[key]! };
    }
  }
  return { status: 'closed', nextOpenDay: null };
}
