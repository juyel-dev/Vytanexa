/**
 * Pure rules for the date-first Planner and the in-app date picker.
 * No React, no I/O: everything here is unit-tested.
 */
import { addDays, formatMinutes, parseHHMM, weekdayOf } from './ist-time.ts';
import { resolveDay, sessionAppliesOn, type ExceptionRow, type SessionRow } from './doctor-schedule.ts';

// ---------- selection limit ----------

/** The database refuses more than 31 dates in one go; the calendar stops at the same number. */
export const MAX_PLANNER_DATES = 31;

/** Adds `incoming` dates to `current` (sorted, no repeats) without going past the limit. */
export function addDatesWithinLimit(current: string[], incoming: string[]): string[] {
  const out = [...current];
  for (const d of incoming) {
    if (out.length >= MAX_PLANNER_DATES) break;
    if (!out.includes(d)) out.push(d);
  }
  return out.sort();
}

// ---------- calendar grid ----------

/** 'YYYY-MM' of a date key. */
export const monthKeyOf = (dateKey: string): string => dateKey.slice(0, 7);

export function addMonths(monthKey: string, n: number): string {
  const [y, m] = monthKey.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export type GridDay = { key: string; day: number; inMonth: boolean };

/** Monday-first month grid: always whole weeks, 4–6 rows. */
export function monthGrid(monthKey: string): GridDay[][] {
  const first = `${monthKey}-01`;
  const gridStart = addDays(first, 1 - weekdayOf(first));
  const lastDay = new Date(Date.UTC(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)), 0)).getUTCDate();
  const last = `${monthKey}-${String(lastDay).padStart(2, '0')}`;
  const gridEnd = addDays(last, 7 - weekdayOf(last));
  const weeks: GridDay[][] = [];
  for (let cursor = gridStart; cursor <= gridEnd; cursor = addDays(cursor, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => {
      const key = addDays(cursor, i);
      return { key, day: Number(key.slice(8, 10)), inMonth: monthKeyOf(key) === monthKey };
    }));
  }
  return weeks;
}

// ---------- time rules (IST "now" is passed in, never read here) ----------

/** True when nothing of the given window can still happen: the date is past, or it is today and the end has passed. */
export function isTimeInPast(dateKey: string, todayKey: string, nowMin: number, endMin: number): boolean {
  if (dateKey < todayKey) return true;
  return dateKey === todayKey && endMin <= nowMin;
}

/** A sensible starting window: 10:00–13:00 for future days; the next half hour (3 h long) for today. */
export function defaultExtraTimes(dateKey: string, todayKey: string, nowMin: number): { start: string; end: string } {
  if (dateKey !== todayKey) return { start: '10:00', end: '13:00' };
  const startMin = Math.min(Math.ceil((nowMin + 1) / 30) * 30, 22 * 60);
  const endMin = Math.min(startMin + 180, 23 * 60 + 59);
  return { start: formatMinutes(startMin), end: formatMinutes(endMin) };
}

export type PlannerFormError = 'noDates' | 'timeRange' | 'past' | 'repeatUntil' | null;

export function validatePlannerForm(input: {
  dates: string[];
  start: string;
  end: string;
  todayKey: string;
  nowMin: number;
  repeat?: 'once' | 'weekly';
  repeatUntil?: string;
}): PlannerFormError {
  if (input.dates.length === 0) return 'noDates';
  const s = parseHHMM(input.start);
  const e = parseHHMM(input.end);
  if (s == null || e == null || e <= s) return 'timeRange';
  const first = [...input.dates].sort()[0]!;
  // A repeating routine may start today even if today's window is over: it simply first runs next week.
  if (input.repeat !== 'weekly' && isTimeInPast(first, input.todayKey, input.nowMin, e)) return 'past';
  if (input.repeat === 'weekly' && input.repeatUntil && input.repeatUntil < first) return 'repeatUntil';
  return null;
}

// ---------- repeat ----------

/** Distinct ISO weekdays of the chosen dates, Monday first. */
export function repeatWeekdays(dates: string[]): number[] {
  return [...new Set(dates.map(weekdayOf))].sort((a, b) => a - b);
}

// ---------- what the doctor already has ----------

export type DayMark = { live: number; changed: boolean };

/** Per-date summary for calendar dots: how many sessions will run, and whether a date-specific change touches it. */
export function dayMarks(sessions: SessionRow[], exceptions: ExceptionRow[], dateKeys: string[], todayKey: string): Record<string, DayMark> {
  const out: Record<string, DayMark> = {};
  for (const key of dateKeys) {
    const items = resolveDay(sessions, exceptions, key);
    out[key] = {
      live: items.filter((i) => !i.cancelled).length,
      // A session added for a future date is normal schedule, not a "change"; only today's additions are extra.
      changed: items.some((i) => (i.source === 'added' ? key === todayKey : i.source !== 'weekly') || i.cancelled),
    };
  }
  return out;
}

export type PlannedChange = {
  id: string;
  date: string;
  kind: 'add' | 'cancel' | 'change';
  chamberId: string | null;
  startMin: number | null;
  endMin: number | null;
  /** For cancel / change: the routine session it replaces. */
  usualChamberId: string | null;
  usualStartMin: number | null;
  usualEndMin: number | null;
  note: string | null;
};

/** Date-specific plans from today on, soonest first. This is what makes extras visible outside the day view. */
export function upcomingChanges(exceptions: ExceptionRow[], sessions: SessionRow[], todayKey: string): PlannedChange[] {
  const byId = new Map(sessions.map((s) => [s.id, s]));
  return exceptions
    .filter((x) => x.on_date >= todayKey)
    .map((x) => {
      const base = x.session_id ? byId.get(x.session_id) : undefined;
      return {
        id: x.id,
        date: x.on_date,
        kind: x.kind,
        chamberId: x.chamber_id,
        startMin: x.start_min,
        endMin: x.end_min,
        usualChamberId: base?.chamber_id ?? null,
        usualStartMin: base?.start_min ?? null,
        usualEndMin: base?.end_min ?? null,
        note: x.note,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startMin ?? a.usualStartMin ?? 0) - (b.startMin ?? b.usualStartMin ?? 0));
}

/** Repeating sessions still in force today or later (expired seasons are history), Monday first. */
export function activeRoutines(sessions: SessionRow[], todayKey: string): SessionRow[] {
  return sessions
    .filter((s) => !s.effective_to || s.effective_to >= todayKey)
    .sort((a, b) => a.weekday - b.weekday || a.start_min - b.start_min || a.end_min - b.end_min);
}

/**
 * Stopping a repeating session: a routine that has not started yet is deleted;
 * one already running ends yesterday, so today's and earlier visits stay intact.
 */
export function stopRoutineAction(s: Pick<SessionRow, 'effective_from' | 'effective_to'>, todayKey: string): { kind: 'delete' } | { kind: 'end'; to: string } {
  if (!s.effective_from || s.effective_from >= todayKey) return { kind: 'delete' };
  return { kind: 'end', to: addDays(todayKey, -1) };
}

export { sessionAppliesOn };

export type PlannedEntry =
  | { kind: 'single'; change: PlannedChange }
  | { kind: 'group'; key: string; changes: PlannedChange[] };

/**
 * Extra sessions added together (same chamber, time and note on several dates)
 * collapse into one entry so a week of identical extras is not seven cards.
 * Cancels and one-day changes always stay single. A group sits where its first date is.
 */
export function groupPlannedChanges(changes: PlannedChange[]): PlannedEntry[] {
  const sig = (c: PlannedChange) => `${c.chamberId}|${c.startMin}|${c.endMin}|${c.note ?? ''}`;
  const buckets = new Map<string, PlannedChange[]>();
  for (const c of changes) {
    if (c.kind !== 'add') continue;
    const k = sig(c);
    buckets.set(k, [...(buckets.get(k) ?? []), c]);
  }
  const out: PlannedEntry[] = [];
  const emitted = new Set<string>();
  for (const c of changes) {
    if (c.kind !== 'add') { out.push({ kind: 'single', change: c }); continue; }
    const k = sig(c);
    const bucket = buckets.get(k)!;
    if (bucket.length < 2) { out.push({ kind: 'single', change: c }); continue; }
    if (emitted.has(k)) continue;
    emitted.add(k);
    out.push({ kind: 'group', key: k, changes: bucket });
  }
  return out;
}
