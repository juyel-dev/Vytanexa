-- #206: rate limiting is server-controlled: allowlisted namespaces, signed web calls,
-- service-only admin path, bounded retention. Run via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(19);

INSERT INTO private.rate_limit_secret (id, secret)
VALUES (true, 'pgtap-secret-pgtap-secret-pgtap-secret-0123')
ON CONFLICT (id) DO UPDATE SET secret = EXCLUDED.secret;

SELECT ok(NOT has_function_privilege('anon', 'private.rate_limit_consume(text,text)', 'EXECUTE'),
  'anon cannot call the private core');
SELECT ok(NOT has_function_privilege('anon', 'public.rate_limit_consume_service(text,text)', 'EXECUTE'),
  'anon cannot call the service path');
SELECT ok(NOT has_function_privilege('authenticated', 'public.admin_prune_rate_limit_events(integer)', 'EXECUTE'),
  'signed-in users cannot prune');
SELECT ok(has_function_privilege('service_role', 'public.rate_limit_consume_service(text,text)', 'EXECUTE'),
  'service role can use the service path');
SELECT ok(NOT has_function_privilege('anon', 'public.check_rate_limit(text,integer,interval)', 'EXECUTE'),
  'anon cannot call the legacy generic function');
SELECT ok(NOT has_function_privilege('authenticated', 'public.check_rate_limit(text,integer,interval)', 'EXECUTE'),
  'authenticated cannot call the legacy generic function');
SELECT ok(NOT has_function_privilege('service_role', 'public.check_rate_limit(text,integer,interval)', 'EXECUTE'),
  'service role cannot call the legacy generic function');
SELECT ok(NOT has_table_privilege('anon', 'public.rate_limit_events', 'INSERT'),
  'anon has no direct table access');

-- Signed web path
SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT public.rate_limit_consume('analytics', 'k1', 'deadbeef')$$,
  'invalid_rate_limit_signature', 'bad signature is rejected');
SELECT throws_ok($$SELECT public.rate_limit_consume('analytics', 'k1', NULL)$$,
  'invalid_rate_limit_signature', 'missing signature is rejected');
RESET ROLE;

-- Core behaviour (as owner): allowlist, bounds, limit enforcement
SELECT throws_ok($$SELECT private.rate_limit_consume('made_up_ns', 'k1')$$,
  'unknown_rate_limit_namespace', 'unknown namespace rejected');
SELECT throws_ok($$SELECT private.rate_limit_consume('analytics', repeat('x', 400))$$,
  'invalid_rate_limit_input', 'oversized subject rejected');
SELECT throws_ok($$SELECT private.rate_limit_consume('analytics', '')$$,
  'invalid_rate_limit_input', 'empty subject rejected');

SELECT is(private.rate_limit_consume('data_export', 'pgtap-user'), true, 'first data_export allowed (limit 1)');
SELECT is(private.rate_limit_consume('data_export', 'pgtap-user'), false, 'second data_export denied');
SELECT is(private.rate_limit_consume('data_export', 'pgtap-other'), true, 'different subject has its own budget');

-- Legacy in-database signature ignores caller-supplied limits
SELECT is(public.check_rate_limit('data_export:pgtap-user', 1000, interval '1 second'), false,
  'legacy check_rate_limit ignores supplied max/window');

-- Retention
INSERT INTO public.rate_limit_events (limit_key, created_at)
VALUES ('analytics:pgtap-old', now() - interval '3 hours'),
       ('junk_ns:pgtap-old', now() - interval '3 days');
SELECT is((public.admin_prune_rate_limit_events(100)->>'deleted')::int >= 2, true,
  'prune removes expired rows (namespace window and unknown namespaces)');
SELECT is((SELECT count(*)::int FROM public.rate_limit_events WHERE limit_key LIKE '%pgtap-old'), 0,
  'expired rows are gone');

SELECT * FROM finish();
ROLLBACK;
