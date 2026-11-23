-- Rating model: ONE source of truth.
--
-- doctors/hospitals.rating_avg + rating_count are a cache of the APPROVED
-- reviews and nothing else. Hand-seeded numbers that no review backs were
-- written into that cache, so the first real review moderation recomputed it
-- and wiped them (4.6/18 -> 0/0). Seeded numbers are also not publishable as
-- ratings: Google requires aggregateRating to come from real user reviews.
--
-- 1. Keep the seeded numbers in a private backup (never displayed/published).
-- 2. Reconcile the cache to the real reviews.
-- 3. Make the recompute robust: row lock (no lost update under concurrency),
--    recompute BOTH old and new target when a review moves, and only fire on
--    changes that can affect the rating.

CREATE TABLE IF NOT EXISTS public.rating_seed_backup (
  entity_type  public.entity_type NOT NULL,
  entity_id    uuid NOT NULL,
  rating_avg   numeric(2,1) NOT NULL,
  rating_count integer NOT NULL,
  backed_up_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (entity_type, entity_id)
);
ALTER TABLE public.rating_seed_backup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.rating_seed_backup FROM PUBLIC, anon, authenticated;

-- Backup every cached rating that the reviews table does not back.
INSERT INTO public.rating_seed_backup (entity_type, entity_id, rating_avg, rating_count)
SELECT 'doctor', d.id, d.rating_avg, d.rating_count
FROM public.doctors d
LEFT JOIN (
  SELECT entity_id, ROUND(AVG(rating)::numeric, 1) AS avg, COUNT(*)::int AS cnt
  FROM public.reviews
  WHERE entity_type = 'doctor' AND status = 'approved' AND deleted_at IS NULL
  GROUP BY entity_id
) s ON s.entity_id = d.id
WHERE d.rating_count > 0
  AND (d.rating_avg, d.rating_count) IS DISTINCT FROM (COALESCE(s.avg, 0), COALESCE(s.cnt, 0))
ON CONFLICT (entity_type, entity_id) DO NOTHING;

INSERT INTO public.rating_seed_backup (entity_type, entity_id, rating_avg, rating_count)
SELECT 'hospital', h.id, h.rating_avg, h.rating_count
FROM public.hospitals h
LEFT JOIN (
  SELECT entity_id, ROUND(AVG(rating)::numeric, 1) AS avg, COUNT(*)::int AS cnt
  FROM public.reviews
  WHERE entity_type = 'hospital' AND status = 'approved' AND deleted_at IS NULL
  GROUP BY entity_id
) s ON s.entity_id = h.id
WHERE h.rating_count > 0
  AND (h.rating_avg, h.rating_count) IS DISTINCT FROM (COALESCE(s.avg, 0), COALESCE(s.cnt, 0))
ON CONFLICT (entity_type, entity_id) DO NOTHING;

-- Recompute helper (lock first so concurrent moderations cannot overwrite each other).
CREATE OR REPLACE FUNCTION public.refresh_entity_rating(p_type public.entity_type, p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_avg   numeric(2,1);
  v_count integer;
BEGIN
  IF p_type = 'doctor' THEN
    PERFORM 1 FROM public.doctors WHERE id = p_id FOR UPDATE;
  ELSIF p_type = 'hospital' THEN
    PERFORM 1 FROM public.hospitals WHERE id = p_id FOR UPDATE;
  ELSE
    RETURN;
  END IF;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT ROUND(AVG(rating)::numeric, 1), COUNT(*)::int
    INTO v_avg, v_count
  FROM public.reviews
  WHERE entity_type = p_type AND entity_id = p_id
    AND status = 'approved' AND deleted_at IS NULL;

  IF p_type = 'doctor' THEN
    UPDATE public.doctors SET rating_avg = COALESCE(v_avg, 0), rating_count = v_count WHERE id = p_id;
  ELSE
    UPDATE public.hospitals SET rating_avg = COALESCE(v_avg, 0), rating_count = v_count WHERE id = p_id;
  END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.refresh_entity_rating(public.entity_type, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.recalc_entity_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF TG_OP <> 'DELETE' THEN
    PERFORM public.refresh_entity_rating(NEW.entity_type, NEW.entity_id);
  END IF;
  IF TG_OP = 'DELETE'
     OR (TG_OP = 'UPDATE' AND (OLD.entity_type, OLD.entity_id) IS DISTINCT FROM (NEW.entity_type, NEW.entity_id)) THEN
    PERFORM public.refresh_entity_rating(OLD.entity_type, OLD.entity_id);
  END IF;
  RETURN NULL; -- AFTER trigger
END;
$function$;
REVOKE ALL ON FUNCTION public.recalc_entity_rating() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_reviews_recalc_rating ON public.reviews;
CREATE TRIGGER trg_reviews_recalc_rating_ins AFTER INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.recalc_entity_rating();
CREATE TRIGGER trg_reviews_recalc_rating_del AFTER DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.recalc_entity_rating();
CREATE TRIGGER trg_reviews_recalc_rating_upd AFTER UPDATE ON public.reviews
  FOR EACH ROW
  WHEN (OLD.rating IS DISTINCT FROM NEW.rating
     OR OLD.status IS DISTINCT FROM NEW.status
     OR OLD.deleted_at IS DISTINCT FROM NEW.deleted_at
     OR OLD.entity_type IS DISTINCT FROM NEW.entity_type
     OR OLD.entity_id IS DISTINCT FROM NEW.entity_id)
  EXECUTE FUNCTION public.recalc_entity_rating();

-- Reconcile the cache to the real reviews (seeded values are in the backup).
UPDATE public.doctors d SET
  rating_avg   = COALESCE(s.avg, 0),
  rating_count = s.cnt
FROM (
  SELECT d2.id, ROUND(AVG(r.rating)::numeric, 1) AS avg, COUNT(r.id)::int AS cnt
  FROM public.doctors d2
  LEFT JOIN public.reviews r ON r.entity_type = 'doctor' AND r.entity_id = d2.id AND r.status = 'approved' AND r.deleted_at IS NULL
  GROUP BY d2.id
) s
WHERE s.id = d.id AND (d.rating_avg, d.rating_count) IS DISTINCT FROM (COALESCE(s.avg, 0), s.cnt);

UPDATE public.hospitals h SET
  rating_avg   = COALESCE(s.avg, 0),
  rating_count = s.cnt
FROM (
  SELECT h2.id, ROUND(AVG(r.rating)::numeric, 1) AS avg, COUNT(r.id)::int AS cnt
  FROM public.hospitals h2
  LEFT JOIN public.reviews r ON r.entity_type = 'hospital' AND r.entity_id = h2.id AND r.status = 'approved' AND r.deleted_at IS NULL
  GROUP BY h2.id
) s
WHERE s.id = h.id AND (h.rating_avg, h.rating_count) IS DISTINCT FROM (COALESCE(s.avg, 0), s.cnt);
