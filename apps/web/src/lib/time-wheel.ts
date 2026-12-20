/**
 * Pure helpers for the Doctor Mode time-wheel picker.
 * The app stores times as 24-hour "HH:mm" strings; the wheel shows 12-hour
 * hour / minute / AM-PM. Every conversion goes through here so that
 * 12 AM (00:xx) and 12 PM (12:xx) are handled in exactly one place.
 */

export type Period = 'AM' | 'PM';

export interface WheelTime {
  /** 1–12 */
  hour: number;
  /** 0–59, every minute is selectable */
  minute: number;
  period: Period;
}

export const WHEEL_HOURS: readonly number[] = Array.from({ length: 12 }, (_, i) => i + 1);
export const WHEEL_MINUTES: readonly number[] = Array.from({ length: 60 }, (_, i) => i);
export const WHEEL_PERIODS: readonly Period[] = ['AM', 'PM'];

const pad = (n: number) => String(n).padStart(2, '0');

/** "HH:mm" (24h) → wheel parts, or null when malformed. */
export function toWheel(hhmm: string): WheelTime | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) return null;
  const h24 = Number(m[1]);
  return { hour: h24 % 12 === 0 ? 12 : h24 % 12, minute: Number(m[2]), period: h24 >= 12 ? 'PM' : 'AM' };
}

/** Wheel parts → "HH:mm" (24h). 12 AM → 00, 12 PM → 12. */
export function fromWheel(w: WheelTime): string {
  const h24 = (w.hour % 12) + (w.period === 'PM' ? 12 : 0);
  return `${pad(h24)}:${pad(w.minute)}`;
}

/** "13:05" → "1:05 PM". Returns '' for a malformed value. */
export function format12(hhmm: string): string {
  const w = toWheel(hhmm);
  return w ? `${w.hour}:${pad(w.minute)} ${w.period}` : '';
}

/** Minutes between two "HH:mm" values, or null when either is malformed or end is not after start. */
export function durationMinutes(start: string, end: string): number | null {
  const s = toWheel(start);
  const e = toWheel(end);
  if (!s || !e) return null;
  const a = Number(fromWheel(s).slice(0, 2)) * 60 + s.minute;
  const b = Number(fromWheel(e).slice(0, 2)) * 60 + e.minute;
  return b > a ? b - a : null;
}
