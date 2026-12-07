-- #206: rate limiting must not be a caller-controlled primitive.
--
-- Before: public.check_rate_limit(key, max, window) was SECURITY DEFINER and
-- executable by anon/authenticated, trusting all three arguments. Anyone could
-- mint unbounded rate_limit_events rows with fresh keys, pick permissive
-- limits, or burn another visitor's quota by guessing their key.
--
-- After:
--   * limits live in private.rate_limit_namespaces (allowlist, bounded values)
--   * private.rate_limit_consume(namespace, subject) is the single atomic
--     implementation (per-key advisory lock, so concurrent calls never exceed
--     the limit)
--   * public.rate_limit_consume(namespace, subject, signature) is what the web
--     server calls with the anon key; the signature is an HMAC only the server
--     (and this database) knows, so direct REST calls are rejected
--   * public.rate_limit_consume_service(...) is service_role-only (admin panel)
--   * public.check_rate_limit(key, max, window) stays ONLY for in-database
--     SECURITY DEFINER callers (donor registration, push subscribe). It now
--     ignores the supplied max/window, resolves the namespace from the key
--     prefix and uses the allowlisted limits. Its API grants are revoked in a
--     follow-up migration once the apps stop calling it over REST.
--   * cleanup is deterministic and observable: public.admin_prune_rate_limit_events
--     (service_role) deletes per-namespace expired rows in batches and records
--     each run in private.rate_limit_cleanup_runs.

CREATE SCHEMA IF NOT EXISTS private;

CREATE TABLE IF NOT EXISTS private.rate_limit_namespaces (
  namespace       text PRIMARY KEY CHECK (namespace ~ '^[a-z][a-z0-9_]{1,40}$'),
  max_count       integer NOT NULL CHECK (max_count BETWEEN 1 AND 1000),
  window_interval interval NOT NULL CHECK (window_interval BETWEEN interval '1 minute' AND interval '90 days')
);
ALTER TABLE private.rate_limit_namespaces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.rate_limit_namespaces FROM PUBLIC, anon, authenticated, service_role;

INSERT INTO private.rate_limit_namespaces (namespace, max_count, window_interval) VALUES
  ('admin_login_ip',      10,  interval '15 minutes'),
  ('admin_login_email',   5,   interval '15 minutes'),
  ('analytics',           120, interval '1 hour'),
  ('data_report_ip',      10,  interval '24 hours'),
  ('answer_submit_ip',    10,  interval '24 hours'),
  ('donor_contact',       5,   interval '1 hour'),
  ('review_ip',           3,   interval '24 hours'),
  ('data_export',         1,   interval '24 hours'),
  ('patient_lead_ip',     20,  interval '1 hour'),
  ('page_submission',     5,   interval '1 hour'),
  ('question_submit_ip',  5,   interval '24 hours'),
  ('question_upvote',     20,  interval '1 hour'),
  ('poll_vote_ip',        10,  interval '1 hour'),
  ('donor_register',      1,   interval '90 days'),
  ('push_sub',            20,  interval '1 hour')
ON CONFLICT (namespace) DO UPDATE
  SET max_count = EXCLUDED.max_count, window_interval = EXCLUDED.window_interval;

-- Single-row HMAC secret shared with the web server (RATE_LIMIT_SECRET).
-- The value is set out-of-band, never in a migration.
CREATE TABLE IF NOT EXISTS private.rate_limit_secret (
  id     boolean PRIMARY KEY DEFAULT true CHECK (id),
  secret text NOT NULL CHECK (length(secret) >= 32)
);
ALTER TABLE private.rate_limit_secret ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.rate_limit_secret FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS private.rate_limit_cleanup_runs (
  id          bigserial PRIMARY KEY,
  ran_at      timestamptz NOT NULL DEFAULT now(),
  deleted     integer NOT NULL,
  batch_size  integer NOT NULL
);
ALTER TABLE private.rate_limit_cleanup_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.rate_limit_cleanup_runs FROM PUBLIC, anon, authenticated, service_role;

CREATE INDEX IF NOT EXISTS idx_rate_limit_events_created_at
  ON public.rate_limit_events (created_at);

-- The table is only ever touched by the SECURITY DEFINER functions below.
REVOKE ALL ON public.rate_limit_events FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.rate_limit_consume(p_namespace text, p_subject text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_max    integer;
  v_window interval;
  v_key    text;
  v_count  bigint;
BEGIN
  IF p_namespace IS NULL OR p_subject IS NULL
     OR pg_catalog.length(p_subject) = 0 OR pg_catalog.length(p_subject) > 320 THEN
    RAISE EXCEPTION 'invalid_rate_limit_input' USING ERRCODE = '22023';
  END IF;

  SELECT n.max_count, n.window_interval INTO v_max, v_window
  FROM private.rate_limit_namespaces n
  WHERE n.namespace = p_namespace;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'unknown_rate_limit_namespace' USING ERRCODE = '22023';
  END IF;

  v_key := p_namespace || ':' || p_subject;

  -- Serialise concurrent consumers of the same key so the count below cannot
  -- be read stale by two transactions at once.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_key, 0));

  SELECT pg_catalog.count(*) INTO v_count
  FROM public.rate_limit_events
  WHERE limit_key = v_key AND created_at > pg_catalog.now() - v_window;

  IF v_count >= v_max THEN
    RETURN false;
  END IF;

  INSERT INTO public.rate_limit_events (limit_key) VALUES (v_key);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION private.rate_limit_consume(text, text) FROM PUBLIC, anon, authenticated, service_role;

-- Web server entry point (anon key + HMAC signature).
CREATE OR REPLACE FUNCTION public.rate_limit_consume(p_namespace text, p_subject text, p_signature text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_secret   text;
  v_expected text;
BEGIN
  SELECT s.secret INTO v_secret FROM private.rate_limit_secret s WHERE s.id;
  IF v_secret IS NULL THEN
    RAISE EXCEPTION 'rate_limit_not_configured' USING ERRCODE = '42501';
  END IF;

  v_expected := pg_catalog.encode(
    extensions.hmac(p_namespace || '|' || p_subject, v_secret, 'sha256'), 'hex');

  IF p_signature IS NULL OR pg_catalog.lower(p_signature) <> v_expected THEN
    RAISE EXCEPTION 'invalid_rate_limit_signature' USING ERRCODE = '42501';
  END IF;

  RETURN private.rate_limit_consume(p_namespace, p_subject);
END;
$$;
REVOKE ALL ON FUNCTION public.rate_limit_consume(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rate_limit_consume(text, text, text) TO anon, authenticated;

-- Admin panel entry point (service role only).
CREATE OR REPLACE FUNCTION public.rate_limit_consume_service(p_namespace text, p_subject text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT private.rate_limit_consume(p_namespace, p_subject);
$$;
REVOKE ALL ON FUNCTION public.rate_limit_consume_service(text, text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rate_limit_consume_service(text, text) TO service_role;

-- Legacy generic signature, kept for in-database SECURITY DEFINER callers
-- (register_blood_donor, push subscribe). Supplied max/window are ignored.
CREATE OR REPLACE FUNCTION public.check_rate_limit(p_key text, p_max_count integer, p_window interval)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_pos integer := pg_catalog.strpos(COALESCE(p_key, ''), ':');
BEGIN
  IF v_pos < 2 THEN
    RAISE EXCEPTION 'invalid_rate_limit_input' USING ERRCODE = '22023';
  END IF;
  RETURN private.rate_limit_consume(
    pg_catalog.substr(p_key, 1, v_pos - 1),
    pg_catalog.substr(p_key, v_pos + 1));
END;
$$;

-- Deterministic, observable retention (service role; called by the admin cron).
CREATE OR REPLACE FUNCTION public.admin_prune_rate_limit_events(p_batch integer DEFAULT 10000)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_batch   integer := LEAST(GREATEST(COALESCE(p_batch, 10000), 100), 50000);
  v_deleted integer;
  v_left    bigint;
BEGIN
  WITH doomed AS (
    SELECT r.id
    FROM public.rate_limit_events r
    LEFT JOIN private.rate_limit_namespaces n
      ON n.namespace = pg_catalog.split_part(r.limit_key, ':', 1)
    WHERE r.created_at < pg_catalog.now() - (COALESCE(n.window_interval, interval '1 day') + interval '1 hour')
    ORDER BY r.id
    LIMIT v_batch
  ), d AS (
    DELETE FROM public.rate_limit_events e USING doomed
    WHERE e.id = doomed.id
    RETURNING 1
  )
  SELECT pg_catalog.count(*) INTO v_deleted FROM d;

  INSERT INTO private.rate_limit_cleanup_runs (deleted, batch_size) VALUES (v_deleted, v_batch);
  DELETE FROM private.rate_limit_cleanup_runs WHERE ran_at < pg_catalog.now() - interval '90 days';

  SELECT pg_catalog.count(*) INTO v_left
  FROM public.rate_limit_events r
  LEFT JOIN private.rate_limit_namespaces n
    ON n.namespace = pg_catalog.split_part(r.limit_key, ':', 1)
  WHERE r.created_at < pg_catalog.now() - (COALESCE(n.window_interval, interval '1 day') + interval '1 hour');

  RETURN pg_catalog.jsonb_build_object('deleted', v_deleted, 'expired_remaining', v_left);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_prune_rate_limit_events(integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_prune_rate_limit_events(integer) TO service_role;
