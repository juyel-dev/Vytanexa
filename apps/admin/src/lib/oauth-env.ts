import 'server-only';
import { redirectPolicyFromEnv, canonicalResource } from './oauth-core.ts';
import type { Ctx } from './oauth-service.ts';
import { supabaseOAuthStore } from './oauth-store-supabase.ts';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

/** Atomic DB-backed limiter. Throws if it cannot decide, so endpoints fail closed. */
export async function consumeLimit(namespace: string, subject: string): Promise<boolean> {
  const { data, error } = await createServiceRoleClient().rpc('rate_limit_consume_service', { p_namespace: namespace, p_subject: subject });
  if (error || typeof data !== 'boolean') throw new Error(`rate limiter unavailable: ${error?.message ?? 'no decision'}`);
  return data;
}

/** Public origin of the admin app (the OAuth issuer). ADMIN_PUBLIC_URL wins; falls back to the notify/Vercel URL. */
export function publicOrigin(): string | null {
  const raw = process.env.ADMIN_PUBLIC_URL || process.env.NOTIFY_BASE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!raw) return null;
  try {
    return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).origin;
  } catch {
    return null;
  }
}

export function mcpResource(): string | null {
  const o = publicOrigin();
  return o ? canonicalResource(`${o}/api/mcp`) : null;
}

/** null when the agent API is switched off (kill switch) or the public URL is not configured. */
export function oauthContext(): Ctx | null {
  if (process.env.AGENT_API_ENABLED !== 'true') return null;
  const issuer = publicOrigin();
  const resource = mcpResource();
  if (!issuer || !resource) return null;
  return { store: supabaseOAuthStore(), resource, issuer, policy: redirectPolicyFromEnv(process.env.OAUTH_REDIRECT_HOSTS), limit: consumeLimit };
}
