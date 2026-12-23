-- Owner decision (23 Dec 2026): delete patient contact requests one year after they were made.
-- Runs inside the existing daily housekeeping call (/api/cron/prune-rate-limits).

CREATE OR REPLACE FUNCTION public.admin_prune_high_volume_tables(p_batch integer DEFAULT 10000)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_batch integer := LEAST(GREATEST(COALESCE(p_batch, 10000), 100), 50000);
  v_ae integer;
  v_ps integer;
  v_ld integer;
BEGIN
  WITH d AS (
    DELETE FROM public.analytics_events
    WHERE id IN (SELECT id FROM public.analytics_events
                 WHERE created_at < pg_catalog.now() - interval '400 days' ORDER BY id LIMIT v_batch)
    RETURNING 1)
  SELECT pg_catalog.count(*) INTO v_ae FROM d;

  -- Only submissions an admin has already handled; unhandled ones are never pruned.
  WITH d AS (
    DELETE FROM public.page_submissions
    WHERE id IN (SELECT id FROM public.page_submissions
                 WHERE handled_at IS NOT NULL AND handled_at < pg_catalog.now() - interval '180 days'
                 ORDER BY id LIMIT v_batch)
    RETURNING 1)
  SELECT pg_catalog.count(*) INTO v_ps FROM d;

  -- Patient contact requests (name, phone, message) are kept for one year, whatever their status.
  -- lead_outcomes and doctor_nudge_log rows go with them (ON DELETE CASCADE).
  WITH d AS (
    DELETE FROM public.leads
    WHERE id IN (SELECT id FROM public.leads
                 WHERE created_at < pg_catalog.now() - interval '1 year'
                 ORDER BY created_at LIMIT v_batch)
    RETURNING 1)
  SELECT pg_catalog.count(*) INTO v_ld FROM d;

  RETURN pg_catalog.jsonb_build_object('analytics_events', v_ae, 'page_submissions', v_ps, 'leads', v_ld);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_prune_high_volume_tables(integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_prune_high_volume_tables(integer) TO service_role;
