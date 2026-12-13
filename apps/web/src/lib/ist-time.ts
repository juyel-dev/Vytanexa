/**
 * India Standard Time helpers. All schedule logic (sessions, statuses,
 * countdowns) is evaluated in IST regardless of the device's time zone, so a
 * doctor travelling or a patient abroad sees the same "today".
 * IST has no DST, so a fixed +05:30 offset is exact.
 */

const IST_OFFSET_MS = 330 * 60_000;

export type IstNow = {
  /** YYYY-MM-DD in IST. */
  dateKey: string;
  /** ISO weekday, Monday = 1 … Sunday = 7. */
  weekday: number;
  /** Minutes since IST midnight, 0–1439. */
  minutes: number;
};

const pad = (n: number) => String(n).padStart(2, '0');

export function istNow(now: Date = new Date()): IstNow {
  const s = new Date(now.getTime() + IST_OFFSET_MS);
  const dow = s.getUTCDay();
  return {
    dateKey: `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}`,
    weekday: dow === 0 ? 7 : dow,
    minutes: s.getUTCHours() * 60 + s.getUTCMinutes(),
  };
}

export function isDateKey(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** ISO weekday (Mon = 1 … Sun = 7) of a YYYY-MM-DD calendar date. */
export function weekdayOf(dateKey: string): number {
  const dow = new Date(`${dateKey}T00:00:00Z`).getUTCDay();
  return dow === 0 ? 7 : dow;
}

export function addDays(dateKey: string, n: number): string {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function formatMinutes(min: number): string {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

/** "HH:MM" → minutes, or null when malformed. */
export function parseHHMM(v: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(v);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export const WEEKDAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type WeekdayKey = (typeof WEEKDAY_KEYS)[number];
export const weekdayKey = (iso: number): WeekdayKey => WEEKDAY_KEYS[iso - 1]!;
