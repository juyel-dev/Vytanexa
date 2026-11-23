-- Agent access contract: token scopes, quota, action queue, grants, lockdown.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(38);

-- Fixtures -------------------------------------------------------------
CREATE TEMP TABLE _t (id uuid);
WITH i AS (
  INSERT INTO public.agent_tokens (name, token_hash, scopes, daily_action_cap)
  VALUES ('pgtap-agent', repeat('a', 64), ARRAY['read', 'propose'], 5)
  RETURNING id
)
INSERT INTO _t SELECT id FROM i;

-- 1. Lockdown: RLS on, nothing for anon/authenticated -----------------------
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.agent_tokens'::regclass),  'agent_tokens has RLS');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.agent_usage'::regclass),   'agent_usage has RLS');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.agent_actions'::regclass), 'agent_actions has RLS');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.agent_grants'::regclass),  'agent_grants has RLS');

SELECT ok(NOT has_table_privilege('anon', 'public.agent_tokens', 'SELECT'),          'anon cannot read agent_tokens');
SELECT ok(NOT has_table_privilege('authenticated', 'public.agent_tokens', 'SELECT'), 'authenticated cannot read agent_tokens');
SELECT ok(NOT has_table_privilege('anon', 'public.agent_usage', 'SELECT'),           'anon cannot read agent_usage');
SELECT ok(NOT has_table_privilege('authenticated', 'public.agent_usage', 'SELECT'),  'authenticated cannot read agent_usage');
SELECT ok(NOT has_table_privilege('anon', 'public.agent_actions', 'SELECT'),          'anon cannot read agent_actions');
SELECT ok(NOT has_table_privilege('authenticated', 'public.agent_actions', 'INSERT'), 'authenticated cannot write agent_actions');
SELECT ok(NOT has_table_privilege('anon', 'public.agent_grants', 'SELECT'),           'anon cannot read agent_grants');
SELECT ok(NOT has_table_privilege('authenticated', 'public.agent_grants', 'UPDATE'),  'authenticated cannot write agent_grants');
SELECT ok(NOT has_function_privilege('anon', 'public.agent_consume_quota(uuid,integer,integer)', 'EXECUTE'),          'anon cannot execute agent_consume_quota');
SELECT ok(NOT has_function_privilege('authenticated', 'public.agent_consume_quota(uuid,integer,integer)', 'EXECUTE'), 'authenticated cannot execute agent_consume_quota');

-- 2. Token scopes ---------------------------------------------------------
SELECT lives_ok(
  $$INSERT INTO public.agent_tokens (name, token_hash, scopes) VALUES ('s-ok', repeat('b', 64), ARRAY['read','moderate','propose'])$$,
  'read/moderate/propose scopes are accepted');
SELECT throws_ok(
  $$INSERT INTO public.agent_tokens (name, token_hash, scopes) VALUES ('s-bad', repeat('c', 64), ARRAY['admin'])$$,
  '23514', NULL, 'unknown scope is rejected');

-- 3. Atomic daily quota (cap 5) ---------------------------------------------
SELECT is(public.agent_consume_quota((SELECT id FROM _t), 3, 5), true,  'quota: 3 of 5 fits');
SELECT is(public.agent_consume_quota((SELECT id FROM _t), 3, 5), false, 'quota: 3 more would exceed the cap');
SELECT is(public.agent_consume_quota((SELECT id FROM _t), 2, 5), true,  'quota: exactly reaching the cap is allowed');
SELECT is(public.agent_consume_quota((SELECT id FROM _t), 1, 5), false, 'quota: over the cap is refused');
SELECT is(public.agent_consume_quota((SELECT id FROM _t), 9, 5), false, 'quota: amount above cap is refused');
SELECT is(public.agent_consume_quota(NULL, 1, 5), false,                 'quota: null token is refused');
SELECT is((SELECT actions FROM public.agent_usage WHERE token_id = (SELECT id FROM _t)), 5, 'quota: refused calls record nothing');

-- 4. Action queue -------------------------------------------------------------
SELECT lives_ok(
  $$INSERT INTO public.agent_actions (token_id, operation, tier, mode, method, path, request_hash, expires_at)
    SELECT id, 'polls.create', 'standard', 'approve', 'POST', '/polls', repeat('1', 64), now() + interval '1 day' FROM _t$$,
  'a pending action can be queued');
SELECT throws_ok(
  $$INSERT INTO public.agent_actions (token_id, operation, tier, mode, method, path, request_hash, expires_at)
    SELECT id, 'polls.create', 'standard', 'approve', 'POST', '/polls', repeat('1', 64), now() + interval '1 day' FROM _t$$,
  '23505', NULL, 'the same pending request cannot be queued twice');
UPDATE public.agent_actions SET status = 'cancelled' WHERE request_hash = repeat('1', 64);
SELECT lives_ok(
  $$INSERT INTO public.agent_actions (token_id, operation, tier, mode, method, path, request_hash, expires_at)
    SELECT id, 'polls.create', 'standard', 'approve', 'POST', '/polls', repeat('1', 64), now() + interval '1 day' FROM _t$$,
  'once the first is no longer pending the request can be proposed again');
SELECT throws_ok(
  $$INSERT INTO public.agent_actions (token_id, operation, tier, mode, method, path, request_hash, expires_at, status)
    SELECT id, 'polls.create', 'standard', 'approve', 'POST', '/polls', repeat('2', 64), now() + interval '1 day', 'bogus' FROM _t$$,
  '23514', NULL, 'invalid status is rejected');
SELECT throws_ok(
  $$INSERT INTO public.agent_actions (token_id, operation, tier, mode, method, path, request_hash, expires_at)
    SELECT id, 'polls.create', 'standard', 'allow', 'GET', '/polls', repeat('3', 64), now() + interval '1 day' FROM _t$$,
  '23514', NULL, 'GET is not a valid action method');

-- 4b. Shadow-mode suggestions ---------------------------------------------
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.agent_suggestions'::regclass), 'agent_suggestions has RLS');
SELECT ok(NOT has_table_privilege('authenticated', 'public.agent_suggestions', 'SELECT'), 'authenticated cannot read agent_suggestions');
SELECT lives_ok(
  $$INSERT INTO public.agent_suggestions (token_id, entity_type, entity_id, suggested_action, reason, confidence)
    SELECT id, 'reviews', gen_random_uuid(), 'approve', 'genuine experience', 80 FROM _t$$,
  'a suggestion can be recorded');
SELECT throws_ok(
  $$INSERT INTO public.agent_suggestions (token_id, entity_type, entity_id, suggested_action, reason)
    SELECT id, 'reviews', gen_random_uuid(), 'delete', 'not a valid action' FROM _t$$,
  '23514', NULL, 'an unknown suggested action is rejected');
SELECT throws_ok(
  $$INSERT INTO public.agent_suggestions (token_id, entity_type, entity_id, suggested_action, reason, confidence)
    SELECT id, 'questions', gen_random_uuid(), 'reject', 'confidence out of range', 101 FROM _t$$,
  '23514', NULL, 'confidence above 100 is rejected');

-- 5. Grants + referential rules ---------------------------------------------------
SELECT throws_ok(
  $$INSERT INTO public.agent_grants (token_id, operation, mode) SELECT id, 'polls.create', 'yolo' FROM _t$$,
  '23514', NULL, 'invalid grant mode is rejected');
SELECT throws_ok(
  $$INSERT INTO public.agent_grants (token_id, operation, mode, daily_limit) SELECT id, 'polls.update', 'allow', 0 FROM _t$$,
  '23514', NULL, 'daily_limit below 1 is rejected');
SELECT lives_ok(
  $$INSERT INTO public.agent_grants (token_id, operation, mode, daily_limit) SELECT id, 'polls.update', 'allow', 5 FROM _t$$,
  'a daily_limit of 5 is accepted');
INSERT INTO public.agent_grants (token_id, operation, mode) SELECT id, 'polls.create', 'allow' FROM _t;
SELECT throws_ok(
  $$DELETE FROM public.agent_tokens WHERE id = (SELECT id FROM _t)$$,
  '23503', NULL, 'a token with recorded actions cannot be deleted (audit trail kept)');
DELETE FROM public.agent_actions WHERE token_id = (SELECT id FROM _t);
DELETE FROM public.agent_tokens WHERE id = (SELECT id FROM _t);
SELECT is((SELECT count(*)::int FROM public.agent_grants WHERE operation = 'polls.create' AND token_id NOT IN (SELECT id FROM public.agent_tokens)), 0, 'grants cascade with their token');

SELECT * FROM finish();
ROLLBACK;
