-- A doctor cannot review their own profile. Same function as before with one extra check
-- (own_profile) after the entity is confirmed to be an available doctor.

CREATE OR REPLACE FUNCTION private.submit_review_impl(
  p_entity_type public.entity_type,
  p_entity_id uuid,
  p_reviewer_name text,
  p_rating integer,
  p_review_text text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_reviewer_name text;
  v_review_text text := pg_catalog.btrim(COALESCE(p_review_text, ''));
  v_user_id uuid := auth.uid();
  v_actor_key text;
  v_rate_key text;
  v_recent_count bigint;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('error', 'auth_required');
  END IF;

  v_reviewer_name := private.viewer_public_name(v_user_id);

  IF p_entity_type IS NULL
     OR p_entity_type NOT IN (
       'doctor'::public.entity_type,
       'hospital'::public.entity_type
     )
     OR p_entity_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('error', 'invalid_entity');
  END IF;

  IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
    RETURN pg_catalog.jsonb_build_object('error', 'invalid_rating');
  END IF;

  IF pg_catalog.char_length(v_review_text) NOT BETWEEN 20 AND 500 THEN
    RETURN pg_catalog.jsonb_build_object('error', 'invalid_review_text');
  END IF;

  IF p_entity_type = 'doctor'::public.entity_type THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.doctors AS d
      WHERE d.id = p_entity_id
        AND d.verification_status = 'verified'::public.verification_status
        AND d.deleted_at IS NULL
    ) THEN
      RETURN pg_catalog.jsonb_build_object('error', 'entity_unavailable');
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.doctor_accounts AS a
      WHERE a.doctor_id = p_entity_id
        AND a.user_id = v_user_id
    ) THEN
      RETURN pg_catalog.jsonb_build_object('error', 'own_profile');
    END IF;
  ELSE
    IF NOT EXISTS (
      SELECT 1
      FROM public.hospitals AS h
      WHERE h.id = p_entity_id
        AND h.verification_status = 'verified'::public.verification_status
        AND h.deleted_at IS NULL
    ) THEN
      RETURN pg_catalog.jsonb_build_object('error', 'entity_unavailable');
    END IF;
  END IF;

  v_actor_key := 'user:' || v_user_id::text;

  v_rate_key :=
    'review_submission:' ||
    pg_catalog.md5(p_entity_type::text || ':' || p_entity_id::text || ':' || v_actor_key);

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_rate_key, 0)
  );

  SELECT pg_catalog.count(*)
    INTO v_recent_count
  FROM public.rate_limit_events AS events
  WHERE events.limit_key = v_rate_key
    AND events.created_at > pg_catalog.now() - interval '24 hours';

  IF v_recent_count >= 3 THEN
    RETURN pg_catalog.jsonb_build_object('error', 'rate_limited');
  END IF;

  INSERT INTO public.rate_limit_events (limit_key)
  VALUES (v_rate_key);

  INSERT INTO public.reviews (
    entity_type,
    entity_id,
    reviewer_name,
    reviewer_phone,
    rating,
    review_text,
    admin_reply,
    status,
    moderated_by,
    moderated_at,
    user_id
  )
  VALUES (
    p_entity_type,
    p_entity_id,
    v_reviewer_name,
    NULL,
    p_rating::smallint,
    v_review_text,
    NULL,
    'pending'::public.moderation_status,
    NULL,
    NULL,
    v_user_id
  );

  RETURN pg_catalog.jsonb_build_object('success', true);
END;
$function$;
