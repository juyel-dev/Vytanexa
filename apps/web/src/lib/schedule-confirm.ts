/** Pure helpers for the doctor's schedule-confirmation reminder. */
export function scheduleConfirmSnoozeKey(doctorId: string): string {
  return `scheduleConfirmSnoozedUntil:${encodeURIComponent(doctorId)}`;
}

export function isScheduleConfirmSnoozed(value: string | null, now = Date.now()): boolean {
  if (value === null || value.trim() === '') return false;
  const until = Number(value);
  return Number.isFinite(until) && until > now;
}
