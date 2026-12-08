import 'server-only';
import { createHmac } from 'node:crypto';

/**
 * Short-lived proof that a database call comes from our server (#211).
 * HMAC-SHA256 of "scope|unixSeconds" with RATE_LIMIT_SECRET (shared only with
 * the database); the database accepts it for 120 seconds. Throws when the
 * secret is not configured so a write is never attempted unsigned.
 */
export function serverProof(scope: 'analytics' | 'page_form'): { p_ts: number; p_sig: string } {
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret) throw new Error('RATE_LIMIT_SECRET is not configured');
  const p_ts = Math.floor(Date.now() / 1000);
  return { p_ts, p_sig: createHmac('sha256', secret).update(`${scope}|${p_ts}`).digest('hex') };
}
