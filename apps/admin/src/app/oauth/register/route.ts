import 'server-only';
import { oauthContext } from '@/lib/oauth-env';
import { getClientIp } from '@/lib/get-client-ip';
import { disabled, limiterUnavailable, oauthFailureResponse, oauthJson, preflight, tooManyRequests } from '@/lib/oauth-http';
import { RETRY_AFTER_S, registerClient } from '@/lib/oauth-service';

export const dynamic = 'force-dynamic';
export const OPTIONS = preflight;

/** RFC 7591 Dynamic Client Registration — public clients only, redirect URIs validated against the policy. */
export async function POST(request: Request) {
  const ctx = oauthContext();
  if (!ctx) return disabled();
  try {
    // Per-IP budget first, before reading or parsing the body.
    try {
      if (!(await ctx.limit!('oauth_register_ip', getClientIp(request)))) return tooManyRequests(RETRY_AFTER_S.register);
    } catch (e) {
      console.error('[oauth] register limiter failed:', e instanceof Error ? e.message : e);
      return limiterUnavailable();
    }
    const text = await request.text();
    if (text.length > 10_000) return oauthJson({ error: 'invalid_client_metadata', error_description: 'body too large' }, 413);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return oauthJson({ error: 'invalid_client_metadata', error_description: 'body must be JSON' }, 400);
    }
    return oauthJson(await registerClient(ctx, body), 201);
  } catch (e) {
    return oauthFailureResponse(e);
  }
}
