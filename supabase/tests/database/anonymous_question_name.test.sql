-- Anonymous questions never keep an author name (OpenCode report B3).
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(2);

CREATE TEMP TABLE _q (id uuid);
WITH c AS (INSERT INTO public.categories (slug) VALUES ('pgtap-anon-name-cat') RETURNING id),
i AS (
  INSERT INTO public.questions (title, category_id, is_anonymous, author_name, status)
  SELECT 'Anonymous question with a leaked name', c.id, true, 'Real Name', 'approved'::public.moderation_status FROM c
  RETURNING id
)
INSERT INTO _q SELECT id FROM i;

SELECT is(
  (SELECT author_name FROM public.questions WHERE id = (SELECT id FROM _q)),
  NULL::text,
  'insert with is_anonymous masks author_name');

UPDATE public.questions SET is_anonymous = false, author_name = 'Visible Name' WHERE id = (SELECT id FROM _q);
UPDATE public.questions SET is_anonymous = true WHERE id = (SELECT id FROM _q);

SELECT is(
  (SELECT author_name FROM public.questions WHERE id = (SELECT id FROM _q)),
  NULL::text,
  'switching a named question to anonymous clears the name');

SELECT * FROM finish();
ROLLBACK;
