-- #212: abuse limits for the OAuth endpoints that anyone on the internet can reach
-- (/oauth/register, /oauth/authorize).
--
--   * per-IP and per-client throttles reuse the allowlisted rate-limit machinery (#206)
--   * a global registration budget is consumed atomically (replaces count-then-insert)
--   * pending (unconsumed, unexpired) authorization requests are capped per client and
--     globally, reserved atomically under an advisory lock
--   * expired requests are purged opportunistically (bounded) on every insert, so cleanup
--     does not depend on the once-a-day cron

INSERT INTO private.rate_limit_namespaces (namespace, max_count, window_interval) VALUES
  ('oauth_register_ip',       5,  interval '1 hour'),
  ('oauth_register_global',   60, interval '1 hour'),
  ('oauth_authorize_ip',      30, interval '15 minutes'),
  ('oauth_authorize_client',  20, interval '15 minutes')
ON CONFLICT (namespace) DO UPDATE
  SET max_count = EXCLUDED.max_count, window_interval = EXCLUDED.window_interval;

CREATE OR REPLACE FUNCTION public.oauth_create_auth_request(
  p_id uuid,
  p_client_id text,
  p_redirect_uri text,
  p_scopes text[],
  p_state text,
  p_code_challenge text,
  p_resource text,
  p_nonce text,
  p_expires_at timestamptz,
  p_max_per_client integer DEFAULT 10,
  p_max_total integer DEFAULT 500
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_client bigint;
  v_total  bigint;
BEGIN
  -- One lock serialises reservations, so the two counts below cannot be read stale.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('oauth_auth_request_reservation', 0));

  -- Bounded housekeeping: at most 100 long-dead rows per call.
  DELETE FROM public.oauth_auth_requests
  WHERE id IN (
    SELECT r.id FROM public.oauth_auth_requests r
    WHERE r.expires_at < pg_catalog.now() - interval '1 hour'
    LIMIT 100
  );

  SELECT pg_catalog.count(*) INTO v_client
  FROM public.oauth_auth_requests
  WHERE client_id = p_client_id AND consumed_at IS NULL AND expires_at > pg_catalog.now();
  IF v_client >= p_max_per_client THEN
    RETURN false;
  END IF;

  SELECT pg_catalog.count(*) INTO v_total
  FROM public.oauth_auth_requests
  WHERE consumed_at IS NULL AND expires_at > pg_catalog.now();
  IF v_total >= p_max_total THEN
    RETURN false;
  END IF;

  INSERT INTO public.oauth_auth_requests
    (id, client_id, redirect_uri, scopes, state, code_challenge, resource, nonce, expires_at)
  VALUES
    (p_id, p_client_id, p_redirect_uri, p_scopes, p_state, p_code_challenge, p_resource, p_nonce, p_expires_at);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.oauth_create_auth_request(uuid, text, text, text[], text, text, text, text, timestamptz, integer, integer)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.oauth_create_auth_request(uuid, text, text, text[], text, text, text, text, timestamptz, integer, integer)
  TO service_role;
