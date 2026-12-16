/**
 * Doctor-wide schedule resolution — pure functions, no I/O.
 *
 * Weekly sessions repeat every week; date-specific exceptions override them:
 *   cancel → the session does not happen that date
 *   change → the session happens that date at another time / chamber
 *   add    → an extra session on that date
 * Everything is evaluated in IST (see ist-time.ts).
 */
import { addDays, formatMinutes, istNow, weekdayKey, weekdayOf } from './ist-time.ts';

export type SessionRow = {
  id: string;
  chamber_id: string;
  weekday: number;
  start_min: number;
  end_min: number;
  /** Seasonal validity (YYYY-MM-DD). Missing or the sentinel bounds mean unbounded. */
  effective_from?: string | null;
  effective_to?: string | null;
};

/** Sentinel bounds stored in the database for an open-ended validity range. */
export const VALIDITY_UNBOUNDED_FROM = '1900-01-01';
export const VALIDITY_UNBOUNDED_TO = '9999-12-31';

/** Whether a recurring session applies on a date, honouring its seasonal validity. */
export function sessionAppliesOn(s: Pick<SessionRow, 'effective_from' | 'effective_to'>, dateKey: string): boolean {
  if (s.effective_from && dateKey < s.effective_from) return false;
  if (s.effective_to && dateKey > s.effective_to) return false;
  return true;
}

/** Stored bound → date-input value ('' renders as unbounded). */
export function validityFromInput(v?: string | null): string {
  return v && v > VALIDITY_UNBOUNDED_FROM ? v : '';
}
export function validityToInput(v?: string | null): string {
  return v && v < VALIDITY_UNBOUNDED_TO ? v : '';
}
/** Date-input value → stored bound. */
export function validityFromDate(v: string): string {
  return v || VALIDITY_UNBOUNDED_FROM;
}
export function validityToDate(v: string): string {
  return v || VALIDITY_UNBOUNDED_TO;
}

export type ExceptionRow = {
  id: string;
  on_date: string;
  kind: 'cancel' | 'add' | 'change';
  session_id: string | null;
  chamber_id: string | null;
  start_min: number | null;
  end_min: number | null;
  note: string | null;
};

export type DayItem = {
  /** Stable React key. */
  key: string;
  sessionId: string | null;
  exceptionId: string | null;
  chamberId: string;
  startMin: number;
  endMin: number;
  cancelled: boolean;
  source: 'weekly' | 'added' | 'changed';
  /** For 'changed': the usual weekly time this replaced. */
  usualStartMin: number | null;
  usualEndMin: number | null;
  note: string | null;
};

/** Everything that happens (or was cancelled) on one calendar date, by start time. */
export function resolveDay(
  sessions: SessionRow[],
  exceptions: ExceptionRow[],
  dateKey: string
): DayItem[] {
  const weekday = weekdayOf(dateKey);
  const todays = exceptions.filter((e) => e.on_date === dateKey);
  const bySession = new Map<string, ExceptionRow>();
  for (const e of todays) if (e.session_id) bySession.set(e.session_id, e);

  const items: DayItem[] = [];
  for (const s of sessions) {
    if (s.weekday !== weekday || !sessionAppliesOn(s, dateKey)) continue;
    const ex = bySession.get(s.id);
    if (ex?.kind === 'cancel') {
      items.push({
        key: `s:${s.id}`,
        sessionId: s.id,
        exceptionId: ex.id,
        chamberId: s.chamber_id,
        startMin: s.start_min,
        endMin: s.end_min,
        cancelled: true,
        source: 'weekly',
        usualStartMin: null,
        usualEndMin: null,
        note: ex.note,
      });
    } else if (ex?.kind === 'change' && ex.start_min != null && ex.end_min != null && ex.chamber_id) {
      items.push({
        key: `s:${s.id}`,
        sessionId: s.id,
        exceptionId: ex.id,
        chamberId: ex.chamber_id,
        startMin: ex.start_min,
        endMin: ex.end_min,
        cancelled: false,
        source: 'changed',
        usualStartMin: s.start_min,
        usualEndMin: s.end_min,
        note: ex.note,
      });
    } else {
      items.push({
        key: `s:${s.id}`,
        sessionId: s.id,
        exceptionId: null,
        chamberId: s.chamber_id,
        startMin: s.start_min,
        endMin: s.end_min,
        cancelled: false,
        source: 'weekly',
        usualStartMin: null,
        usualEndMin: null,
        note: null,
      });
    }
  }
  for (const e of todays) {
    if (e.kind !== 'add' || e.start_min == null || e.end_min == null || !e.chamber_id) continue;
    items.push({
      key: `x:${e.id}`,
      sessionId: null,
      exceptionId: e.id,
      chamberId: e.chamber_id,
      startMin: e.start_min,
      endMin: e.end_min,
      cancelled: false,
      source: 'added',
      usualStartMin: null,
      usualEndMin: null,
      note: e.note,
    });
  }
  return items.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
}

export type SessionStatus =
  | { kind: 'cancelled' }
  | { kind: 'completed' }
  | { kind: 'active'; minutesLeft: number; progress: number }
  | { kind: 'upcoming'; minutesUntil: number | null };

/**
 * Status of one session. `minutesUntil` is only given for today's sessions
 * (a countdown to a session days away is noise).
 */
export function statusOf(
  item: Pick<DayItem, 'startMin' | 'endMin' | 'cancelled'>,
  dateKey: string,
  now: Date = new Date()
): SessionStatus {
  if (item.cancelled) return { kind: 'cancelled' };
  const cur = istNow(now);
  if (dateKey < cur.dateKey) return { kind: 'completed' };
  if (dateKey > cur.dateKey) return { kind: 'upcoming', minutesUntil: null };
  if (cur.minutes >= item.endMin) return { kind: 'completed' };
  if (cur.minutes >= item.startMin) {
    const total = item.endMin - item.startMin;
    return {
      kind: 'active',
      minutesLeft: item.endMin - cur.minutes,
      progress: total > 0 ? (cur.minutes - item.startMin) / total : 1,
    };
  }
  return { kind: 'upcoming', minutesUntil: item.startMin - cur.minutes };
}

/**
 * Consecutive sessions in different chambers with a short gap. This is a
 * warning only — the doctor may genuinely manage it — never a hard error.
 */
export function travelWarnings(
  items: DayItem[],
  minGapMin = 30
): { fromKey: string; toKey: string; gapMin: number }[] {
  const live = items.filter((i) => !i.cancelled).sort((a, b) => a.startMin - b.startMin);
  const out: { fromKey: string; toKey: string; gapMin: number }[] = [];
  for (let i = 0; i < live.length - 1; i++) {
    const a = live[i]!;
    const b = live[i + 1]!;
    const gap = b.startMin - a.endMin;
    if (a.chamberId !== b.chamberId && gap >= 0 && gap < minGapMin) {
      out.push({ fromKey: a.key, toKey: b.key, gapMin: gap });
    }
  }
  return out;
}

/** Whether [start,end) overlaps any live session of the day (cancelled ones are free). */
export function overlapsDay(
  items: DayItem[],
  startMin: number,
  endMin: number,
  ignoreKey?: string
): DayItem | null {
  for (const i of items) {
    if (i.cancelled || i.key === ignoreKey) continue;
    if (i.startMin < endMin && startMin < i.endMin) return i;
  }
  return null;
}

/** Next N dates (inclusive of `from`) as YYYY-MM-DD. */
export function dateRange(from: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(from, i));
}

/**
 * "Extra" only means something today: an unplanned session squeezed into the day.
 * A session added for tomorrow or later is simply part of that day's normal schedule.
 */
export function isExtraSession(source: string, dateKey: string, todayKey: string): boolean {
  return source === 'added' && dateKey === todayKey;
}

/** Regular weekly hours of one chamber, in the shape the profile screens render. */
export type RegularHoursSlot = { day: string; open: string; close: string };

/**
 * The canonical regular weekly hours of a chamber on `todayKey` (IST date):
 * only recurring sessions whose validity range contains that date. A future
 * season is not regular yet and an expired one is gone — decided by the date,
 * never by a cache that only refreshes when a session is edited.
 */
export function regularHoursOn(
  sessions: Pick<SessionRow, 'chamber_id' | 'weekday' | 'start_min' | 'end_min' | 'effective_from' | 'effective_to'>[],
  chamberId: string,
  todayKey: string,
): RegularHoursSlot[] {
  return sessions
    .filter((s) => s.chamber_id === chamberId && sessionAppliesOn(s, todayKey))
    .sort((a, b) => a.weekday - b.weekday || a.start_min - b.start_min)
    .map((s) => ({ day: weekdayKey(s.weekday), open: formatMinutes(s.start_min), close: formatMinutes(s.end_min) }));
}
