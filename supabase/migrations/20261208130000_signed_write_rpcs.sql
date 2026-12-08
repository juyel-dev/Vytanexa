-- #211 (step 1): analytics_events and page_submissions were directly writable by anon
-- through the Data REST API (WITH CHECK (true) / minimal checks), bypassing the
-- app's validation and rate limits.
--
-- Now:
--   * no direct anon/authenticated INSERT on either table (policies dropped,
--     privileges revoked)
--   * the web server writes through two validated SECURITY DEFINER RPCs that
--     also require a short-lived HMAC server proof (same secret as the rate
--     limiter), so a direct REST/RPC call cannot create rows at all
--   * the RPCs re-validate: event allowlist, metadata/payload size, published
--     page + real report_form block; identity/IP/moderation fields are never
--     taken from the caller
--   * retention helper for both tables (service role; no data is deleted here)

-- ---- server proof -------------------------------------------------------
CREATE OR REPLACE FUNCTION private.verify_server_proof(p_scope text, p_ts bigint, p_sig text)
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_secret text;
BEGIN
  SELECT s.secret INTO v_secret FROM private.rate_limit_secret s WHERE s.id;
  IF v_secret IS NULL THEN
    RAISE EXCEPTION 'server_proof_not_configured' USING ERRCODE = '42501';
  END IF;
  IF p_ts IS NULL OR p_sig IS NULL
     OR pg_catalog.abs(extract(epoch FROM pg_catalog.now())::bigint - p_ts) > 120
     OR pg_catalog.lower(p_sig) <> pg_catalog.encode(
          extensions.hmac(p_scope || '|' || p_ts::text, v_secret, 'sha256'), 'hex') THEN
    RAISE EXCEPTION 'invalid_server_proof' USING ERRCODE = '42501';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION private.verify_server_proof(text, bigint, text) FROM PUBLIC, anon, authenticated, service_role;

-- ---- analytics ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS private.analytics_event_types (event_type text PRIMARY KEY);
ALTER TABLE private.analytics_event_types ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.analytics_event_types FROM PUBLIC, anon, authenticated, service_role;
INSERT INTO private.analytics_event_types (event_type) VALUES
  ('ad_click'), ('ad_impression'), ('answer_submit'), ('article_read_complete'), ('article_view'),
  ('blood_bank_call_click'), ('blood_donor_contact_reveal'), ('blood_donor_registration'), ('call_click'),
  ('cta_click'), ('data_export_request'), ('data_report_submit'), ('doctor_view'), ('emergency_call_click'),
  ('emergency_page_view'), ('find_related_doctors'), ('hospital_view'), ('lead_submit'), ('poll_view'),
  ('poll_vote'), ('question_upvote'), ('question_view'), ('related_article_click'), ('review_submit'),
  ('search'), ('search_select'), ('share'), ('specialty_chip_click'), ('symptom_view'), ('tab_view'),
  ('test_search'), ('whatsapp_click')
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.record_analytics_event(
  p_event_type text, p_entity_type text, p_entity_id text, p_location_id uuid,
  p_metadata jsonb, p_device_type text, p_ts bigint, p_sig text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_entity uuid;
BEGIN
  PERFORM private.verify_server_proof('analytics', p_ts, p_sig);

  IF NOT EXISTS (SELECT 1 FROM private.analytics_event_types t WHERE t.event_type = p_event_type) THEN
    RAISE EXCEPTION 'unknown_event_type' USING ERRCODE = '22023';
  END IF;
  IF p_entity_type IS NOT NULL AND pg_catalog.length(p_entity_type) > 64 THEN
    RAISE EXCEPTION 'invalid_entity_type' USING ERRCODE = '22023';
  END IF;
  IF p_metadata IS NOT NULL AND (pg_catalog.jsonb_typeof(p_metadata) <> 'object'
                                 OR pg_catalog.length(p_metadata::text) > 2048) THEN
    RAISE EXCEPTION 'invalid_metadata' USING ERRCODE = '22023';
  END IF;
  -- entity_id is a uuid column; non-uuid ids (slugs etc.) are simply not attributed.
  IF p_entity_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_entity := p_entity_id::uuid;
  END IF;

  -- user_id, session_id and created_at are never taken from the caller.
  INSERT INTO public.analytics_events (event_type, entity_type, entity_id, location_id, metadata, device_type)
  VALUES (p_event_type, p_entity_type, v_entity, p_location_id, COALESCE(p_metadata, '{}'::jsonb),
          CASE WHEN p_device_type = 'mobile' THEN 'mobile' ELSE 'desktop' END);
END;
$$;
REVOKE ALL ON FUNCTION public.record_analytics_event(text, text, text, uuid, jsonb, text, bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_analytics_event(text, text, text, uuid, jsonb, text, bigint, text) TO anon, authenticated;

-- ---- page submissions ---------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_page_form(
  p_page_id uuid, p_block_index integer, p_data jsonb, p_phone text, p_ts bigint, p_sig text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  PERFORM private.verify_server_proof('page_form', p_ts, p_sig);

  IF p_data IS NULL OR pg_catalog.jsonb_typeof(p_data) <> 'object' OR pg_catalog.length(p_data::text) > 10000 THEN
    RAISE EXCEPTION 'invalid_submission' USING ERRCODE = '22023';
  END IF;
  IF p_phone IS NOT NULL AND p_phone !~ '^[6-9][0-9]{9}$' THEN
    RAISE EXCEPTION 'invalid_phone' USING ERRCODE = '22023';
  END IF;
  IF p_block_index IS NULL OR p_block_index < 0 OR NOT EXISTS (
       SELECT 1 FROM public.custom_pages cp
       WHERE cp.id = p_page_id AND cp.is_published AND cp.deleted_at IS NULL
         AND (cp.blocks -> p_block_index ->> 'type') = 'report_form') THEN
    RAISE EXCEPTION 'unknown_form' USING ERRCODE = '22023';
  END IF;

  -- handled_at / handled_by / ip_address are never taken from the caller.
  INSERT INTO public.page_submissions (page_id, block_index, submission_data, submitter_phone)
  VALUES (p_page_id, p_block_index, p_data, p_phone);
END;
$$;
REVOKE ALL ON FUNCTION public.submit_page_form(uuid, integer, jsonb, text, bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_page_form(uuid, integer, jsonb, text, bigint, text) TO anon, authenticated;

-- ---- retention (service role; run by the admin cron) --------------------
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

  RETURN pg_catalog.jsonb_build_object('analytics_events', v_ae, 'page_submissions', v_ps);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_prune_high_volume_tables(integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_prune_high_volume_tables(integer) TO service_role;
