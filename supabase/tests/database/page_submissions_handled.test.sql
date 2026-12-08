-- page_submissions inbox columns + no public write/read path (#118, tightened in #211).
-- Valid submissions go through public.submit_page_form (see anon_write_paths.test.sql).
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(8);

SELECT has_column('public', 'page_submissions', 'handled_at', 'handled_at column exists');
SELECT has_column('public', 'page_submissions', 'handled_by', 'handled_by column exists');
SELECT col_is_null('public', 'page_submissions', 'handled_at', 'handled_at is nullable (NULL = new)');
SELECT col_is_fk('public', 'page_submissions', 'handled_by', 'handled_by references an admin');

INSERT INTO public.custom_pages (id, slug, title)
VALUES ('00000000-0000-4000-8000-000000000118', 'pgtap-page-submissions', 'pgtap page');

-- The public can no longer insert directly, in any form (including pre-marked as handled).
SET LOCAL ROLE anon;
SELECT throws_ok(
  $$INSERT INTO public.page_submissions (page_id, block_index, submission_data)
    VALUES ('00000000-0000-4000-8000-000000000118', 0, '{"message":"pgtap"}'::jsonb)$$,
  '42501', NULL, 'anon cannot insert a submission directly'
);
SELECT throws_ok(
  $$INSERT INTO public.page_submissions (page_id, block_index, submission_data, handled_at)
    VALUES ('00000000-0000-4000-8000-000000000118', 0, '{"message":"x"}'::jsonb, now())$$,
  '42501', NULL, 'anon cannot insert a submission that is already marked handled'
);
SELECT throws_ok(
  $$INSERT INTO public.page_submissions (page_id, block_index, submission_data, handled_by)
    VALUES ('00000000-0000-4000-8000-000000000118', 0, '{"message":"x"}'::jsonb, gen_random_uuid())$$,
  '42501', NULL, 'anon cannot set handled_by on insert'
);
RESET ROLE;

SELECT is(
  (SELECT count(*)::int FROM pg_policies WHERE schemaname = 'public' AND tablename = 'page_submissions'),
  0,
  'no policy at all: the public can neither read nor write submissions'
);

SELECT * FROM finish();
ROLLBACK;
