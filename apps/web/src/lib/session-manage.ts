/**
 * Pure helpers for the weekly session manager: validating the form, grouping
 * sessions by chamber, and turning an RPC error into something the UI can word.
 */
import { parseHHMM } from './ist-time.ts';
import type { SessionRow } from './doctor-schedule.ts';

export type SessionFormError = 'noDays' | 'timeRange' | 'dateRange';

/** Returns the first problem with the form, or null when it can be submitted. */
export function validateSessionForm(days: number[], start: string, end: string, from = '', to = ''): SessionFormError | null {
  if (days.length === 0) return 'noDays';
  const s = parseHHMM(start);
  const e = parseHHMM(end);
  if (s == null || e == null || e <= s) return 'timeRange';
  if (from && to && to < from) return 'dateRange';
  return null;
}

export type SessionErrorKind =
  | 'overlap'
  | 'timeRange'
  | 'dateRange'
  | 'tooMany'
  | 'tooManyChanges'
  | 'invalidDate'
  | 'notOnDate'
  | 'timeInPast'
  | 'sessionOver'
  | 'invalidDates'
  | 'gone'
  | 'signedOut'
  | 'invalidWeekdays'
  | 'generic';

export type SessionRpcError = {
  kind: SessionErrorKind;
  /** Present for overlaps when the database named the clashing session. */
  clash?: { chamber: string; start: string; end: string; date?: string };
};

/** Maps a PostgREST error from the session RPCs. `details` carries the clash JSON for overlaps. */
export function sessionRpcError(error: { message?: string | null; details?: string | null } | null | undefined): SessionRpcError {
  const message = (error?.message ?? '').trim();
  switch (message) {
    case 'session_overlap': {
      try {
        const d = JSON.parse(error?.details ?? '') as { chamber_name?: unknown; start?: unknown; end?: unknown; date?: unknown };
        if (typeof d.chamber_name === 'string' && typeof d.start === 'string' && typeof d.end === 'string') {
          return { kind: 'overlap', clash: { chamber: d.chamber_name, start: d.start, end: d.end, ...(typeof d.date === 'string' ? { date: d.date } : {}) } };
        }
      } catch {
        /* no usable detail */
      }
      return { kind: 'overlap' };
    }
    case 'invalid_time_range':
      return { kind: 'timeRange' };
    case 'invalid_date_range':
      return { kind: 'dateRange' };
    case 'invalid_weekdays':
      return { kind: 'invalidWeekdays' };
    case 'too_many_sessions':
      return { kind: 'tooMany' };
    case 'too_many_exceptions':
      return { kind: 'tooManyChanges' };
    case 'invalid_date':
      return { kind: 'invalidDate' };
    case 'session_not_on_date':
      return { kind: 'notOnDate' };
    case 'time_in_past':
      return { kind: 'timeInPast' };
    case 'session_over':
      return { kind: 'sessionOver' };
    case 'invalid_dates':
      return { kind: 'invalidDates' };
    case 'chamber_not_found':
    case 'session_not_found':
    case 'exception_not_found':
      return { kind: 'gone' };
    case 'not_authenticated':
    case 'no_doctor_profile':
      return { kind: 'signedOut' };
    default:
      return { kind: 'generic' };
  }
}

/** Sessions of one chamber ordered Monday → Sunday, then by start time. */
export function sessionsForChamber(sessions: SessionRow[], chamberId: string): SessionRow[] {
  return sessions
    .filter((s) => s.chamber_id === chamberId)
    .sort((a, b) => a.weekday - b.weekday || a.start_min - b.start_min || a.end_min - b.end_min);
}

/** Weekday numbers (1 = Monday … 7 = Sunday) for the "Mon–Sat" quick pick. */
export const WORKDAYS = [1, 2, 3, 4, 5, 6] as const;
