/**
 * Pure helpers for the "running late / not sitting today" status:
 * parsing the row, wording the RPC errors, counting what is left of today,
 * and deciding what patients should be told.
 */
import type { DayItem } from './doctor-schedule.ts';

export const LATE_OPTIONS = [15, 30, 60, 90] as const;
export type LateMinutes = (typeof LATE_OPTIONS)[number];

export type DayStatus = { kind: 'late'; minutes: number } | { kind: 'off' } | null;

export type DayStatusRow = { kind: string; late_minutes: number | null } | null | undefined;

/** Turns a table row into a status; anything unexpected is treated as no status. */
export function parseDayStatus(row: DayStatusRow): DayStatus {
  if (!row) return null;
  if (row.kind === 'off') return { kind: 'off' };
  if (row.kind === 'late' && typeof row.late_minutes === 'number' && row.late_minutes > 0) {
    return { kind: 'late', minutes: row.late_minutes };
  }
  return null;
}

export type DayStatusErrorKind =
  | 'noSessionsLeft'
  | 'alreadyOff'
  | 'hasCustomChanges'
  | 'invalidMinutes'
  | 'nothingToUndo'
  | 'signedOut'
  | 'generic';

export function dayStatusError(error: { message?: string | null } | null | undefined): DayStatusErrorKind {
  switch ((error?.message ?? '').trim()) {
    case 'no_sessions_left': return 'noSessionsLeft';
    case 'already_off': return 'alreadyOff';
    case 'has_custom_changes': return 'hasCustomChanges';
    case 'invalid_minutes': return 'invalidMinutes';
    case 'no_status': return 'nothingToUndo';
    case 'not_authenticated':
    case 'no_doctor_profile': return 'signedOut';
    default: return 'generic';
  }
}

/** Sessions today that have not finished yet (cancelled ones do not count). */
export function remainingToday(items: DayItem[], nowMin: number): number {
  return items.filter((i) => !i.cancelled && i.endMin > nowMin).length;
}

/**
 * What the status card should offer.
 *  - 'hidden': nothing to say or do (no status and no session left today)
 *  - 'actions': buttons to mark late / off
 *  - 'late' / 'off': a banner for the active status, with Change / Undo
 */
export function cardMode(status: DayStatus, remaining: number): 'hidden' | 'actions' | 'late' | 'off' {
  if (status?.kind === 'off') return 'off';
  if (status?.kind === 'late') return 'late';
  return remaining > 0 ? 'actions' : 'hidden';
}

/** Minutes late to show patients, or null. Only while the doctor still has sessions today. */
export function publicLateMinutes(status: DayStatus, hasSessionToday: boolean): number | null {
  return status?.kind === 'late' && hasSessionToday ? status.minutes : null;
}
