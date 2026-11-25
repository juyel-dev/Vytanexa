-- OAuth-for-MCP schema contract: lockdown, constraints, cascade on revoke/delete.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(20);

-- 1. Lockdown ---------------------------------------------------------------
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.oauth_clients'::regclass),       'oauth_clients has RLS');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.oauth_auth_requests'::regclass), 'oauth_auth_requests has RLS');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.oauth_grants'::regclass),        'oauth_grants has RLS');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.oauth_codes'::regclass),         'oauth_codes has RLS');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.oauth_tokens'::regclass),        'oauth_tokens has RLS');
SELECT ok(NOT has_table_privilege('anon', 'public.oauth_tokens', 'SELECT'),           'anon cannot read oauth_tokens');
SELECT ok(NOT has_table_privilege('authenticated', 'public.oauth_tokens', 'SELECT'),  'authenticated cannot read oauth_tokens');
SELECT ok(NOT has_table_privilege('anon', 'public.oauth_codes', 'INSERT'),            'anon cannot write oauth_codes');
SELECT ok(NOT has_table_privilege('authenticated', 'public.oauth_clients', 'INSERT'), 'authenticated cannot register clients');
SELECT ok(NOT has_table_privilege('authenticated', 'public.oauth_grants', 'SELECT'),  'authenticated cannot read oauth_grants');

-- 2. Fixtures ---------------------------------------------------------------
INSERT INTO public.oauth_clients (client_id, client_name, redirect_uris)
VALUES ('vtx_cli_' || repeat('a', 32), 'pgtap client', ARRAY['https://claude.ai/api/mcp/auth_callback']);

CREATE TEMP TABLE _t (agent_id uuid, grant_id uuid);
WITH a AS (
  INSERT INTO public.agent_tokens (name, token_hash, scopes)
  VALUES ('oauth: pgtap', repeat('d', 64), ARRAY['read'])
  RETURNING id
), g AS (
  INSERT INTO public.oauth_grants (client_id, agent_token_id, scopes, resource)
  SELECT 'vtx_cli_' || repeat('a', 32), a.id, ARRAY['read'], 'https://x.test/api/mcp' FROM a
  RETURNING id, agent_token_id
)
INSERT INTO _t SELECT agent_token_id, id FROM g;

INSERT INTO public.oauth_tokens (token_hash, kind, grant_id, expires_at)
SELECT repeat('e', 64), 'access',  grant_id, now() + interval '1 hour' FROM _t;
INSERT INTO public.oauth_tokens (token_hash, kind, grant_id, expires_at)
SELECT repeat('f', 64), 'refresh', grant_id, now() + interval '30 days' FROM _t;

-- 3. Constraints --------------------------------------------------------------
SELECT throws_ok(
  $$INSERT INTO public.oauth_clients (client_id, client_name, redirect_uris) VALUES ('bad-id', 'x', ARRAY['https://a.test/cb'])$$,
  '23514', NULL, 'client_id must have the vtx_cli_ format');
SELECT throws_ok(
  $$INSERT INTO public.oauth_clients (client_id, client_name, redirect_uris) VALUES ('vtx_cli_' || repeat('b', 32), 'x', ARRAY[]::text[])$$,
  '23514', NULL, 'a client needs at least one redirect uri');
SELECT throws_ok(
  $$INSERT INTO public.oauth_tokens (token_hash, kind, grant_id, expires_at) SELECT repeat('1', 64), 'bearer', grant_id, now() FROM _t$$,
  '23514', NULL, 'token kind is access|refresh');
SELECT throws_ok(
  $$INSERT INTO public.oauth_grants (client_id, agent_token_id, scopes, resource) SELECT 'vtx_cli_' || repeat('a', 32), agent_id, ARRAY['read'], 'r' FROM _t$$,
  '23505', NULL, 'one grant per agent token');
SELECT throws_ok(
  $$INSERT INTO public.oauth_grants (client_id, agent_token_id, scopes, resource)
    SELECT 'vtx_cli_' || repeat('a', 32), gen_random_uuid(), ARRAY['admin'], 'r'$$,
  NULL, NULL, 'unknown scopes (or missing agent token) are rejected');
SELECT throws_ok(
  $$INSERT INTO public.oauth_codes (code_hash, grant_id, client_id, redirect_uri, code_challenge, resource, expires_at)
    SELECT repeat('2', 63), grant_id, 'c', 'r', repeat('x', 43), 'r', now() FROM _t$$,
  '23514', NULL, 'code hash must be a 64-char digest');
SELECT lives_ok(
  $$INSERT INTO public.oauth_auth_requests (client_id, redirect_uri, scopes, code_challenge, resource, nonce, expires_at)
    VALUES ('vtx_cli_' || repeat('a', 32), 'https://claude.ai/api/mcp/auth_callback', ARRAY['read'], repeat('c', 43), 'https://x.test/api/mcp', repeat('n', 32), now() + interval '10 minutes')$$,
  'a valid auth request is accepted');
SELECT throws_ok(
  $$INSERT INTO public.oauth_auth_requests (client_id, redirect_uri, scopes, code_challenge, resource, nonce, expires_at)
    VALUES ('vtx_cli_' || repeat('a', 32), 'https://claude.ai/cb', ARRAY['read'], 'short', 'r', repeat('n', 32), now())$$,
  '23514', NULL, 'PKCE challenge must be 43 chars (S256)');

-- 4. Revoking/deleting the agent token removes every OAuth credential --------
DELETE FROM public.agent_tokens WHERE id = (SELECT agent_id FROM _t);
SELECT is((SELECT count(*)::int FROM public.oauth_grants  WHERE client_id = 'vtx_cli_' || repeat('a', 32)), 0, 'deleting the agent token removes its grant');
SELECT is((SELECT count(*)::int FROM public.oauth_tokens  WHERE token_hash IN (repeat('e', 64), repeat('f', 64))), 0, 'and every access/refresh token');

SELECT * FROM finish();
ROLLBACK;
