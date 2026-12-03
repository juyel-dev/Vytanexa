-- get_my_answers(): own answers only, with statuses, safe question info (issue #148).
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(10);

-- Fixtures (as the table owner, before impersonating) -------------------------
INSERT INTO auth.users (id, instance_id, aud, role, email)
VALUES ('00000000-0000-0000-0000-0000000001a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-ans-a@example.com'),
       ('00000000-0000-0000-0000-0000000001a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-ans-b@example.com');
INSERT INTO public.users (id, name)
VALUES ('00000000-0000-0000-0000-0000000001a1', 'Answerer A'),
       ('00000000-0000-0000-0000-0000000001a2', 'Answerer B')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.questions (id, title, status)
VALUES ('00000000-0000-0000-0000-0000000001b1', 'Public question', 'approved'),
       ('00000000-0000-0000-0000-0000000001b2', 'Hidden pending question', 'pending');

INSERT INTO public.answers (id, question_id, body, status, user_id, deleted_at)
VALUES
  ('00000000-0000-0000-0000-0000000001c1', '00000000-0000-0000-0000-0000000001b1', 'A pending answer', 'pending',  '00000000-0000-0000-0000-0000000001a1', NULL),
  ('00000000-0000-0000-0000-0000000001c2', '00000000-0000-0000-0000-0000000001b1', 'A approved answer', 'approved', '00000000-0000-0000-0000-0000000001a1', NULL),
  ('00000000-0000-0000-0000-0000000001c3', '00000000-0000-0000-0000-0000000001b1', 'A rejected answer', 'rejected', '00000000-0000-0000-0000-0000000001a1', NULL),
  ('00000000-0000-0000-0000-0000000001c4', '00000000-0000-0000-0000-0000000001b2', 'A answer on a now-hidden question', 'approved', '00000000-0000-0000-0000-0000000001a1', NULL),
  ('00000000-0000-0000-0000-0000000001c5', '00000000-0000-0000-0000-0000000001b1', 'A deleted answer', 'approved', '00000000-0000-0000-0000-0000000001a1', now()),
  ('00000000-0000-0000-0000-0000000001c6', '00000000-0000-0000-0000-0000000001b1', 'B answer', 'approved', '00000000-0000-0000-0000-0000000001a2', NULL),
  ('00000000-0000-0000-0000-0000000001c7', '00000000-0000-0000-0000-0000000001b1', 'Guest answer without a user', 'approved', NULL, NULL);

-- Privileges and shape (no user-id parameter) ----------------------------------
SELECT is((SELECT pronargs FROM pg_catalog.pg_proc WHERE oid = 'public.get_my_answers()'::regprocedure), 0::smallint,
  'get_my_answers takes no arguments, so a caller cannot widen it to another user');
SELECT ok(has_function_privilege('authenticated', 'public.get_my_answers()', 'EXECUTE'), 'authenticated can execute get_my_answers');
SELECT ok(NOT has_function_privilege('anon', 'public.get_my_answers()', 'EXECUTE'), 'anon cannot execute get_my_answers');

-- As user A -----------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001a1', true);

SELECT is((SELECT count(*)::int FROM public.get_my_answers()), 4,
  'A sees their 4 live answers (deleted answer excluded)');
SELECT is((SELECT count(*)::int FROM public.get_my_answers() WHERE body IN ('B answer', 'Guest answer without a user')), 0,
  'A never sees another user''s or a guest''s answer');
SELECT is((SELECT array_agg(status::text ORDER BY status::text) FROM public.get_my_answers() WHERE question_id IS NOT NULL),
  ARRAY['approved', 'pending', 'rejected'],
  'pending, approved and rejected answers are all visible to their author');
SELECT is((SELECT question_title FROM public.get_my_answers() WHERE body = 'A approved answer'), 'Public question',
  'the related public question is identified');
SELECT ok((SELECT question_id IS NULL AND question_title IS NULL FROM public.get_my_answers() WHERE body = 'A answer on a now-hidden question'),
  'an unpublished question''s id and title are not exposed through an answer');

-- Signed in as nobody (no sub claim) -----------------------------------------------
SELECT pg_catalog.set_config('request.jwt.claim.sub', '', true);
SELECT is((SELECT count(*)::int FROM public.get_my_answers()), 0, 'without an authenticated user the RPC returns no rows');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
