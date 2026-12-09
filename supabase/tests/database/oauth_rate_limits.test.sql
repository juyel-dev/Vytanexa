-- #212: OAuth abuse limits. Run via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(11);

SELECT ok(NOT has_function_privilege('anon', 'public.oauth_create_auth_request(uuid,text,text,text[],text,text,text,text,timestamptz,integer,integer)', 'EXECUTE'),
  'anon cannot reserve auth requests');
SELECT ok(NOT has_function_privilege('authenticated', 'public.oauth_create_auth_request(uuid,text,text,text[],text,text,text,text,timestamptz,integer,integer)', 'EXECUTE'),
  'authenticated cannot reserve auth requests');
SELECT ok(has_function_privilege('service_role', 'public.oauth_create_auth_request(uuid,text,text,text[],text,text,text,text,timestamptz,integer,integer)', 'EXECUTE'),
  'service role can reserve auth requests');

SELECT is((SELECT max_count FROM private.rate_limit_namespaces WHERE namespace = 'oauth_register_ip'), 5,
  'per-IP registration limit is seeded');
SELECT is((SELECT max_count FROM private.rate_limit_namespaces WHERE namespace = 'oauth_register_global'), 60,
  'global registration budget is seeded');

INSERT INTO public.oauth_clients (client_id, client_name, redirect_uris)
VALUES ('vtx_cli_00000000000000000000000000000001', 'A', ARRAY['https://a.test/cb']),
       ('vtx_cli_00000000000000000000000000000002', 'B', ARRAY['https://b.test/cb']);

CREATE TEMP TABLE res(n int, ok boolean);
DO $$
DECLARE i int; r boolean;
BEGIN
  FOR i IN 1..4 LOOP
    r := public.oauth_create_auth_request(gen_random_uuid(), 'vtx_cli_00000000000000000000000000000001',
      'https://a.test/cb', ARRAY['read'], NULL, repeat('a', 43), 'https://r.test', repeat('n', 32),
      now() + interval '10 minutes', 3, 100);
    INSERT INTO res VALUES (i, r);
  END LOOP;
END $$;

SELECT is((SELECT count(*)::int FROM res WHERE ok), 3, 'per-client cap lets exactly 3 through');
SELECT is((SELECT ok FROM res WHERE n = 4), false, 'the 4th pending request is refused');

SELECT is(public.oauth_create_auth_request(gen_random_uuid(), 'vtx_cli_00000000000000000000000000000002',
  'https://b.test/cb', ARRAY['read'], NULL, repeat('a', 43), 'https://r.test', repeat('n', 32),
  now() + interval '10 minutes', 3, 100), true, 'another client is unaffected by the first one''s cap');

SELECT is(public.oauth_create_auth_request(gen_random_uuid(), 'vtx_cli_00000000000000000000000000000002',
  'https://b.test/cb', ARRAY['read'], NULL, repeat('a', 43), 'https://r.test', repeat('n', 32),
  now() + interval '10 minutes', 3, 4), false, 'global cap refuses once total pending reaches it');

-- consumed and expired requests stop counting, long-dead rows are purged
UPDATE public.oauth_auth_requests SET consumed_at = now() WHERE client_id = 'vtx_cli_00000000000000000000000000000001';
INSERT INTO public.oauth_auth_requests (client_id, redirect_uri, scopes, code_challenge, resource, nonce, expires_at)
VALUES ('vtx_cli_00000000000000000000000000000001', 'https://a.test/cb', ARRAY['read'], repeat('a', 43), 'https://r.test', repeat('n', 32), now() - interval '3 hours');
SELECT is(public.oauth_create_auth_request(gen_random_uuid(), 'vtx_cli_00000000000000000000000000000001',
  'https://a.test/cb', ARRAY['read'], NULL, repeat('a', 43), 'https://r.test', repeat('n', 32),
  now() + interval '10 minutes', 3, 100), true, 'consumed requests free the client''s slots');
SELECT is((SELECT count(*)::int FROM public.oauth_auth_requests WHERE expires_at < now() - interval '1 hour'), 0,
  'long-expired requests were purged by the insert');

SELECT * FROM finish();
ROLLBACK;
