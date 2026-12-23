/** Admin schedule manager: input rules and date logic shared by the API and the UI. */
import { z } from 'zod';

export const OPEN_FROM = '1900-01-01';
export const OPEN_TO = '9999-12-31';
export const DAY_LABELS = ['সোম', 'মঙ্গল', 'বুধ', 'বৃহস্পতি', 'শুক্র', 'শনি', 'রবি'] as const; // ISO weekday 1..7

const id = z.string().uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const toMinutes = (t: string): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export const toTime = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const istToday = (now = new Date()): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
export const isoWeekday = (key: string): number => new Date(`${key}T12:00:00Z`).getUTCDay() || 7;

export type Validity = 'current' | 'upcoming' | 'expired';
export function validity(from: string, to: string, today: string): Validity {
  return to < today ? 'expired' : from > today ? 'upcoming' : 'current';
}

export const scheduleActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('save_session'), sessionId: id.optional(), chamberId: id,
    weekdays: z.array(z.number().int().min(1).max(7)).min(1).max(7),
    start: time, end: time, from: date, to: date,
  }),
  z.object({ action: z.literal('delete_session'), sessionId: id }),
  z.object({ action: z.literal('cancel_date'), sessionId: id, date }),
  z.object({ action: z.literal('delete_exception'), exceptionId: id }),
  z.object({ action: z.literal('day_off') }),
  z.object({ action: z.literal('day_late'), minutes: z.union([z.literal(15), z.literal(30), z.literal(60), z.literal(90)]) }),
  z.object({ action: z.literal('clear_day') }),
]);
export type ScheduleAction = z.infer<typeof scheduleActionSchema>;
