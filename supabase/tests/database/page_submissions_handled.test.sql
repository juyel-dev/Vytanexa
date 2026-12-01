-- page_submissions inbox columns + write-only public drop box (#118).
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(11);

SELECT has_column('public', 'page_submissions', 'handled_at', 'handled_at column exists');
SELECT has_column('public', 'page_submissions', 'handled_by', 'handled_by column exists');
SELECT col_is_null('public', 'page_submissions', 'handled_at', 'handled_at is nullable (NULL = new)');
SELECT col_is_fk('public', 'page_submissions', 'handled_by', 'handled_by references an admin');

INSERT INTO public.custom_pages (id, slug, title)
VALUES ('00000000-0000-4000-8000-000000000118', 'pgtap-page-submissions', 'pgtap page');

-- Public visitors can still drop a normal submission ...
SET LOCAL ROLE anon;
SELECT lives_ok(
  $$INSERT INTO public.page_submissions (page_id, block_index, submission_data)
    VALUES ('00000000-0000-4000-8000-000000000118', 0, '{"message":"pgtap"}'::jsonb)$$,
  'anon can insert a normal submission'
);
-- ... but cannot pre-mark it as handled, or as handled by someone.
SELECT throws_ok(
  $$INSERT INTO public.page_submissions (page_id, block_index, submission_data, handled_at)
    VALUES ('00000000-0000-4000-8000-000000000118', 0, '{"message":"x"}'::jsonb, now())$$,
  '42501',
  NULL,
  'anon cannot insert a submission that is already marked handled'
);
SELECT throws_ok(
  $$INSERT INTO public.page_submissions (page_id, block_index, submission_data, handled_by)
    VALUES ('00000000-0000-4000-8000-000000000118', 0, '{"message":"x"}'::jsonb, gen_random_uuid())$$,
  '42501',
  NULL,
  'anon cannot set handled_by on insert'
);
RESET ROLE;

SELECT is(
  (SELECT count(*)::int FROM public.page_submissions
    WHERE page_id = '00000000-0000-4000-8000-000000000118' AND handled_at IS NULL),
  1,
  'the accepted submission starts out as new'
);

-- Policy shape does not depend on table grants: only an INSERT policy exists, and it pins handled_*.
SELECT is(
  (SELECT count(*)::int FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'page_submissions'
      AND cmd <> 'INSERT'),
  0,
  'no SELECT/UPDATE/DELETE/ALL policy: the public cannot read or change submissions'
);
SELECT is(
  (SELECT count(*)::int FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'page_submissions' AND cmd = 'INSERT'),
  1,
  'exactly one INSERT policy'
);
SELECT matches(
  (SELECT with_check FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'page_submissions' AND cmd = 'INSERT'),
  'handled_at IS NULL',
  'the INSERT policy requires handled_at IS NULL'
);

SELECT * FROM finish();
ROLLBACK;
