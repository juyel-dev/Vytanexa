export type NudgeMode = 'nudge' | 'digest';

export type NudgeSummary = {
  mode: NudgeMode;
  /** Notifications the database created this round (one per doctor). */
  created: number;
  /** Pushes that reached the push service for at least one device. */
  pushed: number;
  /** Push is not configured on the server: notifications exist in-app only. */
  pushNotConfigured: number;
  /** Pushes that errored or reached no device. */
  failed: number;
};

/** Only the two known modes are accepted; anything else is a caller mistake, not a default. */
export function parseNudgeMode(raw: string | null | undefined): NudgeMode {
  if (raw === 'nudge' || raw === 'digest') return raw;
  throw new Error('invalid_mode');
}

type OutcomeLike = { error: string } | { alreadySent: true } | { configured: false } | { configured: true; sent: number };

export function summariseNudgeOutcomes(mode: NudgeMode, outcomes: OutcomeLike[]): NudgeSummary {
  const summary: NudgeSummary = { mode, created: outcomes.length, pushed: 0, pushNotConfigured: 0, failed: 0 };
  for (const o of outcomes) {
    if ('error' in o) summary.failed++;
    else if ('alreadySent' in o) continue;
    else if (!o.configured) summary.pushNotConfigured++;
    else if (o.sent > 0) summary.pushed++;
    else summary.failed++;
  }
  return summary;
}
