-- #208: an access-token JWT outlives account deletion / sign-out until it expires.
-- Sensitive donor RPCs must confirm the account AND session are still alive.
--
-- private.active_user_id() returns auth.uid() only when:
--   * the JWT carries a session_id  -> that session still exists in auth.sessions
--     for the same user (deleting the user cascades its sessions);
--   * the JWT has no session_id (older tokens) -> the auth.users row still exists.
-- Otherwise NULL. Callers must treat NULL as "not signed in".

CREATE OR REPLACE FUNCTION private.active_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT u.id
  FROM auth.users u
  WHERE u.id = auth.uid()
    AND (
      NULLIF(auth.jwt() ->> 'session_id', '') IS NULL
      OR EXISTS (
        SELECT 1 FROM auth.sessions s
        WHERE s.id = (auth.jwt() ->> 'session_id')::uuid
          AND s.user_id = u.id
      )
    );
$$;
REVOKE ALL ON FUNCTION private.active_user_id() FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_blood_donors(p_blood_group text DEFAULT NULL::text, p_location_id uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 30)
RETURNS TABLE(id uuid, name text, blood_group text, location_id uuid, last_donated_at date)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT d.id, d.name, d.blood_group, d.location_id, d.last_donated_at
  FROM blood_donors d
  WHERE private.active_user_id() IS NOT NULL
    AND d.verification_status = 'verified'
    AND d.deleted_at IS NULL
    AND d.consent_contact = true
    AND (p_blood_group IS NULL OR d.blood_group = p_blood_group)
    AND (p_location_id IS NULL OR d.location_id = p_location_id)
  ORDER BY d.created_at DESC, d.id
  LIMIT least(greatest(coalesce(p_limit, 30), 1), 100);
$function$;

CREATE OR REPLACE FUNCTION public.get_donor_phone(p_donor_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_user_id uuid := private.active_user_id();
  v_phone text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'authentication_required';
  END IF;

  -- Rate limit only runs after the live account/session check above.
  IF NOT private.consume_donor_phone_rate_limit(v_user_id) THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P4290',
      MESSAGE = 'donor_phone_rate_limited';
  END IF;

  SELECT d.phone
    INTO v_phone
  FROM public.blood_donors AS d
  WHERE d.id = p_donor_id
    AND d.verification_status = 'verified'
    AND d.deleted_at IS NULL
    AND d.consent_contact = true;

  RETURN v_phone;
END;
$function$;

CREATE OR REPLACE FUNCTION private.consume_donor_phone_rate_limit(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_key text := 'donor_phone:' || pg_catalog.md5(p_user_id::text);
  v_count bigint;
BEGIN
  -- Defence in depth: never spend (or grant) quota for an account/session that is gone.
  IF p_user_id IS NULL OR p_user_id IS DISTINCT FROM private.active_user_id() THEN
    RETURN false;
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_key, 0)
  );

  SELECT count(*)
    INTO v_count
  FROM public.rate_limit_events
  WHERE limit_key = v_key
    AND created_at > pg_catalog.now() - interval '1 hour';

  IF v_count >= 5 THEN
    RETURN false;
  END IF;

  INSERT INTO public.rate_limit_events(limit_key)
  VALUES (v_key);

  RETURN true;
END;
$function$;
