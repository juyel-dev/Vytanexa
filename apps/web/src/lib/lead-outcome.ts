/** Pure helpers for request outcomes and the doctor's weekly summary. */

export const OUTCOMES = ['came', 'no_show', 'not_interested'] as const;
export type Outcome = (typeof OUTCOMES)[number];

export function parseOutcome(value: unknown): Outcome | null {
  return typeof value === 'string' && (OUTCOMES as readonly string[]).includes(value) ? (value as Outcome) : null;
}

/** An outcome only makes sense once the doctor has been in touch. */
export function canRecordOutcome(status: string): boolean {
  return status === 'contacted' || status === 'completed';
}

export type OutcomeErrorKind = 'notContacted' | 'notFound' | 'signedOut' | 'generic';

export function outcomeError(error: { message?: string | null } | null | undefined): OutcomeErrorKind {
  switch ((error?.message ?? '').trim()) {
    case 'not_contacted': return 'notContacted';
    case 'lead_not_found': return 'notFound';
    case 'not_authenticated': return 'signedOut';
    default: return 'generic';
  }
}

export type WeeklySummary = {
  newRequests: number;
  answered: number;
  medianReplyMinutes: number | null;
  outcomesRecorded: number;
  came: number;
  totalRequests: number;
};

type SummaryRow = {
  new_requests: number | null; answered: number | null; median_reply_minutes: number | null;
  outcomes_recorded: number | null; came: number | null; total_requests: number | null;
} | null | undefined;

export function parseWeeklySummary(row: SummaryRow): WeeklySummary | null {
  if (!row) return null;
  return {
    newRequests: row.new_requests ?? 0,
    answered: row.answered ?? 0,
    medianReplyMinutes: row.median_reply_minutes == null ? null : Math.max(0, Math.round(row.median_reply_minutes)),
    outcomesRecorded: row.outcomes_recorded ?? 0,
    came: row.came ?? 0,
    totalRequests: row.total_requests ?? 0,
  };
}

export type SummaryTile = 'newRequests' | 'answered' | 'reply' | 'came';

/**
 * Which tiles to show. A tile is hidden, not zeroed, when its number is unknown:
 * reply time needs at least one answered request, and "came" needs at least one recorded outcome.
 */
export function summaryTiles(s: WeeklySummary): SummaryTile[] {
  const tiles: SummaryTile[] = ['newRequests', 'answered'];
  if (s.medianReplyMinutes !== null) tiles.push('reply');
  if (s.outcomesRecorded > 0) tiles.push('came');
  return tiles;
}

/** A brand-new doctor has nothing to summarise yet. */
export function summaryIsEmpty(s: WeeklySummary): boolean {
  return s.totalRequests === 0;
}

/** Splits minutes into a value and unit so each language can word it: 45 min, 2 h, 1 d. */
export function replyParts(minutes: number): { value: number; unit: 'min' | 'h' | 'd' } {
  if (minutes < 60) return { value: Math.max(1, minutes), unit: 'min' };
  if (minutes < 60 * 24) return { value: Math.round(minutes / 60), unit: 'h' };
  return { value: Math.round(minutes / (60 * 24)), unit: 'd' };
}
