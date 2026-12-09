-- Export requests go through request_data_export(); no direct table access. Run via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(8);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000009a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-export-1@example.com');

SELECT ok(NOT has_table_privilege('anon', 'public.data_export_requests', 'SELECT'), 'anon cannot read the queue');
SELECT ok(NOT has_table_privilege('authenticated', 'public.data_export_requests', 'INSERT'), 'authenticated cannot insert directly');
SELECT ok(NOT has_function_privilege('anon', 'public.request_data_export()', 'EXECUTE'), 'anon cannot call the RPC');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000009a1","role":"authenticated"}', true);
SELECT is(public.request_data_export(), 'created', 'first request is queued');
SELECT is(public.request_data_export(), 'already_pending', 'a repeat while pending is not queued twice');

SELECT pg_catalog.set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT is(public.request_data_export(), 'unauthenticated', 'no user means no request');

RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.data_export_requests WHERE user_id = '00000000-0000-0000-0000-0000000009a1'), 1, 'exactly one pending row');
UPDATE public.data_export_requests SET status = 'fulfilled', handled_at = now() WHERE user_id = '00000000-0000-0000-0000-0000000009a1';
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000009a1","role":"authenticated"}', true);
SELECT is(public.request_data_export(), 'created', 'after fulfilment a new request can be made');

SELECT * FROM finish();
ROLLBACK;
