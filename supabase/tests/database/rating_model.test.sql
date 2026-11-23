-- Rating cache = approved, non-deleted reviews only; robust recompute.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(12);

CREATE TEMP TABLE _f (cat uuid, d1 uuid, d2 uuid);
WITH c AS (INSERT INTO public.categories (slug) VALUES ('pgtap-rating-cat') RETURNING id),
     a AS (INSERT INTO public.doctors (slug, category_id) SELECT 'pgtap-doc-1', id FROM c RETURNING id),
     b AS (INSERT INTO public.doctors (slug, category_id) SELECT 'pgtap-doc-2', id FROM c RETURNING id)
INSERT INTO _f SELECT (SELECT id FROM c), (SELECT id FROM a), (SELECT id FROM b);

CREATE TEMP TABLE _r (r4 uuid, r5 uuid);

SELECT is((SELECT rating_count FROM public.doctors WHERE id = (SELECT d1 FROM _f)), 0, 'no reviews -> count 0');

-- pending reviews never count
INSERT INTO public.reviews (entity_type, entity_id, reviewer_name, rating, review_text, status)
  SELECT 'doctor', d1, 'pgtap', 5, 'pgtap review text long enough to pass', 'pending' FROM _f;
SELECT is((SELECT rating_count FROM public.doctors WHERE id = (SELECT d1 FROM _f)), 0, 'pending review is not counted');

-- approving counts it
WITH a AS (
  INSERT INTO public.reviews (entity_type, entity_id, reviewer_name, rating, review_text, status)
  SELECT 'doctor', d1, 'pgtap', 4, 'pgtap review text long enough to pass', 'approved' FROM _f RETURNING id
), b AS (
  INSERT INTO public.reviews (entity_type, entity_id, reviewer_name, rating, review_text, status)
  SELECT 'doctor', d1, 'pgtap', 5, 'pgtap review text long enough to pass', 'approved' FROM _f RETURNING id
)
INSERT INTO _r SELECT (SELECT id FROM a), (SELECT id FROM b);
SELECT is((SELECT rating_count FROM public.doctors WHERE id = (SELECT d1 FROM _f)), 2, 'two approved reviews counted');
SELECT is((SELECT rating_avg FROM public.doctors WHERE id = (SELECT d1 FROM _f)), 4.5::numeric, 'average of approved reviews');

UPDATE public.reviews SET status = 'approved' WHERE entity_id = (SELECT d1 FROM _f) AND status = 'pending';
SELECT is((SELECT rating_count FROM public.doctors WHERE id = (SELECT d1 FROM _f)), 3, 'moderating pending -> approved updates the cache');

UPDATE public.reviews SET status = 'rejected' WHERE id = (SELECT r5 FROM _r);
SELECT is((SELECT rating_count FROM public.doctors WHERE id = (SELECT d1 FROM _f)), 2, 'rejecting removes it from the cache');

UPDATE public.reviews SET deleted_at = now() WHERE id = (SELECT r4 FROM _r);
SELECT is((SELECT rating_count FROM public.doctors WHERE id = (SELECT d1 FROM _f)), 1, 'soft-deleting removes it from the cache');

-- moving a review recomputes BOTH doctors
UPDATE public.reviews SET entity_id = (SELECT d2 FROM _f) WHERE entity_id = (SELECT d1 FROM _f) AND status = 'approved';
SELECT is((SELECT rating_count FROM public.doctors WHERE id = (SELECT d1 FROM _f)), 0, 'old target recomputed when a review moves');
SELECT is((SELECT rating_count FROM public.doctors WHERE id = (SELECT d2 FROM _f)), 1, 'new target recomputed when a review moves');

-- hard delete
DELETE FROM public.reviews WHERE entity_id = (SELECT d2 FROM _f);
SELECT is((SELECT rating_count FROM public.doctors WHERE id = (SELECT d2 FROM _f)), 0, 'deleting a review updates the cache');

-- lockdown
SELECT ok(NOT has_function_privilege('anon', 'public.refresh_entity_rating(public.entity_type,uuid)', 'EXECUTE'), 'anon cannot call refresh_entity_rating');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.rating_seed_backup'::regclass) AND NOT has_table_privilege('authenticated', 'public.rating_seed_backup', 'SELECT'), 'seed backup is private');

SELECT * FROM finish();
ROLLBACK;
