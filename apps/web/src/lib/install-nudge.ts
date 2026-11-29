/**
 * Install-prompt schedule ("Torn-Edge Black Ribbon", issue: install prompt UX).
 * Pure functions only — storage, timers and rendering live in
 * components/pwa/InstallPromptHost.tsx.
 *
 * Rules (owner-specified, refined):
 *  - visit 1: offer after 3 min of active use; visit 2: after 2 min.
 *  - "Later" (or ignoring the ribbon) counts as a decline. After a decline
 *    the ribbon is never shown again in the same visit.
 *  - the first decline only needs a *new visit* (so visit 2 offers again);
 *    from the second decline on, back off by 1, 2, 3 days and then 7 days
 *    forever — it never stops, but never gets more frequent than weekly.
 */

export const FIRST_VISIT_ENGAGED_S = 180;
export const RETURN_ENGAGED_S = 120;
/** A tab left in the background longer than this counts as a new visit. */
export const VISIT_GAP_MS = 30 * 60 * 1000;
/** An un-answered ribbon hides itself and counts as a decline. */
export const RIBBON_AUTO_HIDE_MS = 15_000;
/** The button-less "install from Footer & More" ribbon, fades included. */
export const CONFIRM_TOTAL_MS = 1_500;

const DAY_MS = 24 * 60 * 60 * 1000;
export const BACKOFF_DAYS = [1, 2, 3, 7] as const;

export interface NudgeState {
  /** Visits counted so far (including the current one once begun). */
  visits: number;
  /** Declines so far ("Later", ignored, or a dismissed browser dialog). */
  laters: number;
  lastLaterAt: number | null;
  /** Visit number in which the last decline happened. */
  lastLaterVisit: number;
}

export const initialNudgeState = (): NudgeState => ({
  visits: 0,
  laters: 0,
  lastLaterAt: null,
  lastLaterVisit: 0,
});

export const beginVisit = (s: NudgeState): NudgeState => ({ ...s, visits: s.visits + 1 });

export const recordLater = (s: NudgeState, now: number): NudgeState => ({
  ...s,
  laters: s.laters + 1,
  lastLaterAt: now,
  lastLaterVisit: s.visits,
});

/** Wait after the Nth decline (N >= 2): 1d, 2d, 3d, then 7d forever. */
export function backoffMs(laters: number): number {
  const idx = Math.min(Math.max(laters - 2, 0), BACKOFF_DAYS.length - 1);
  return BACKOFF_DAYS[idx]! * DAY_MS;
}

export function engagedSecondsNeeded(s: NudgeState): number {
  return s.visits <= 1 && s.laters === 0 ? FIRST_VISIT_ENGAGED_S : RETURN_ENGAGED_S;
}

/** Should the install ribbon be offered right now? */
export function isDue(s: NudgeState, now: number, engagedSeconds: number): boolean {
  if (s.visits < 1) return false;
  // Declined during this very visit: leave the user alone until the next one.
  if (s.laters >= 1 && s.visits <= s.lastLaterVisit) return false;
  if (s.laters >= 2 && s.lastLaterAt !== null && now - s.lastLaterAt < backoffMs(s.laters)) {
    return false;
  }
  return engagedSeconds >= engagedSecondsNeeded(s);
}

/** A new visit starts with a fresh browser session or after a long absence. */
export function isNewVisit(hasSessionMarker: boolean, hiddenForMs: number): boolean {
  return !hasSessionMarker || hiddenForMs > VISIT_GAP_MS;
}

export function parseNudgeState(raw: string | null): NudgeState | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<NudgeState>;
    const int = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
    if (!int(o.visits) || !int(o.laters) || !int(o.lastLaterVisit)) return null;
    if (o.lastLaterAt !== null && !int(o.lastLaterAt)) return null;
    return {
      visits: o.visits as number,
      laters: o.laters as number,
      lastLaterAt: (o.lastLaterAt as number | null) ?? null,
      lastLaterVisit: o.lastLaterVisit as number,
    };
  } catch {
    return null;
  }
}

/**
 * People who dismissed the old Home banner (it never came back) re-enter the
 * schedule as if they had declined twice just now: first ribbon in a day.
 */
export function stateFromLegacyDismissal(now: number): NudgeState {
  return { visits: 0, laters: 2, lastLaterAt: now, lastLaterVisit: 0 };
}
