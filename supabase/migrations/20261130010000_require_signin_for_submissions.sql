-- Enforce sign-in inside the submission RPCs (issue #111).
--
-- PR #109 made the web routes require a session and derive the public name from
-- the account, but submit_review / submit_question / submit_answer stayed callable
-- by anonymous PostgREST clients, so a guest could bypass the route and post under
-- any typed name. The database now enforces both rules itself:
--   * auth.uid() IS NULL  -> {"error": "auth_required"} (before any other check)
--   * the public name is derived here from public.users.name using the same rule as
--     apps/web/src/lib/public-name.ts (first name + last initial, fallback
--     'Vytanexa user'); any name passed by the caller is ignored.
-- Function signatures, grants and the SECURITY DEFINER/INVOKER split are unchanged,
-- so the public wrappers and web routes keep working. Guest rate-limit branches are
-- gone because a guest can no longer reach them; signed-in rate keys are unchanged.

-- Mirror of publicDisplayName() in apps/web/src/lib/public-name.ts, for one candidate.
-- Differences kept deliberately small: only ASCII punctuation/digits are trimmed from
-- token ends (PostgreSQL regex has no \p{L}), and emoji are removed by common ranges.
CREATE OR REPLACE FUNCTION private.public_display_name(p_raw text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog
AS $function$
DECLARE
  v_src text := pg_catalog.btrim(COALESCE(p_raw, ''));
  v_tokens text[] := ARRAY[]::text[];
  v_token text;
  v_first text;
  v_last text;
BEGIN
  IF v_src = '' THEN
    RETURN '';
  END IF;

  -- An email-like value contributes only its local part.
  IF pg_catalog.strpos(v_src, '@') > 0 THEN
    v_src := pg_catalog.split_part(v_src, '@', 1);
    v_src := pg_catalog.regexp_replace(v_src, '[._+-]+', ' ', 'g');
    v_src := pg_catalog.regexp_replace(v_src, '[0-9]+', ' ', 'g');
  END IF;

  v_src := normalize(v_src, NFC);
  -- Control characters, zero-width/bidi marks, variation selectors and emoji.
  v_src := pg_catalog.regexp_replace(
    v_src,
    '[\x00-\x1F\x7F-\x9F\u200B-\u200F\u2028-\u202E\uFE0F\U0001F000-\U0001FAFF\u2600-\u27BF]',
    ' ',
    'g'
  );

  FOREACH v_token IN ARRAY pg_catalog.regexp_split_to_array(pg_catalog.btrim(v_src), '\s+')
  LOOP
    v_token := pg_catalog.regexp_replace(v_token, '^[\x00-\x40\x5B-\x60\x7B-\x7F]+', '');
    v_token := pg_catalog.regexp_replace(v_token, '[\x00-\x40\x5B-\x60\x7B-\x7F]+$', '');
    IF v_token ~ '[^\x00-\x40\x5B-\x60\x7B-\x7F]' THEN
      v_tokens := pg_catalog.array_append(v_tokens, v_token);
    END IF;
  END LOOP;

  IF pg_catalog.cardinality(v_tokens) = 0 THEN
    RETURN '';
  END IF;

  v_first := pg_catalog.left(v_tokens[1], 24);
  IF pg_catalog.cardinality(v_tokens) > 1 THEN
    v_last := v_tokens[pg_catalog.cardinality(v_tokens)];
    RETURN v_first || ' ' || pg_catalog.left(v_last, 1) || '.';
  END IF;
  RETURN v_first;
END;
$function$;

-- The name shown publicly next to a review/question/answer for an account.
CREATE OR REPLACE FUNCTION private.viewer_public_name(p_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT CASE
    WHEN pg_catalog.char_length(derived.name) >= 2 THEN derived.name
    ELSE 'Vytanexa user'
  END
  FROM (
    SELECT private.public_display_name(
      (SELECT u.name FROM public.users AS u WHERE u.id = p_user_id)
    ) AS name
  ) AS derived;
$function$;

REVOKE ALL ON FUNCTION private.public_display_name(text)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION private.viewer_public_name(uuid)
  FROM PUBLIC, anon, authenticated, service_role;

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

  -- p_reviewer_name is kept for signature compatibility and ignored: the public
  -- name always comes from the signed-in account.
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

CREATE OR REPLACE FUNCTION private.submit_question_impl(
  p_title text,
  p_body text,
  p_category_id uuid,
  p_is_anonymous boolean,
  p_author_name text,
  p_author_phone text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_title text := pg_catalog.btrim(COALESCE(p_title, ''));
  v_body text := NULLIF(pg_catalog.btrim(COALESCE(p_body, '')), '');
  v_is_anonymous boolean := COALESCE(p_is_anonymous, false);
  v_author_name text;
  v_author_phone text := NULLIF(pg_catalog.btrim(COALESCE(p_author_phone, '')), '');
  v_user_id uuid := auth.uid();
  v_actor_key text;
  v_rate_key text;
  v_recent_count bigint;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('error', 'auth_required');
  END IF;

  -- p_author_name is kept for signature compatibility and ignored: the public name
  -- comes from the signed-in account, and anonymous questions carry no name at all.
  v_author_name := CASE
    WHEN v_is_anonymous THEN NULL
    ELSE private.viewer_public_name(v_user_id)
  END;

  IF NOT EXISTS (
    SELECT 1
    FROM public.app_settings AS settings
    WHERE settings.id = 1
      AND settings.features -> 'community_qa' = 'true'::jsonb
  ) THEN
    RETURN pg_catalog.jsonb_build_object('error', 'feature_disabled');
  END IF;

  IF pg_catalog.char_length(v_title) NOT BETWEEN 10 AND 200 THEN
    RETURN pg_catalog.jsonb_build_object('error', 'invalid_title');
  END IF;

  IF v_body IS NOT NULL AND pg_catalog.char_length(v_body) > 2000 THEN
    RETURN pg_catalog.jsonb_build_object('error', 'invalid_body');
  END IF;

  IF p_category_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.categories AS c
    WHERE c.id = p_category_id
      AND c.is_active = true
      AND c.deleted_at IS NULL
  ) THEN
    RETURN pg_catalog.jsonb_build_object('error', 'invalid_category');
  END IF;

  IF v_author_phone IS NOT NULL
     AND (
       pg_catalog.char_length(v_author_phone) > 20
       OR v_author_phone !~ '^[+]?[0-9][0-9 ()-]{5,18}[0-9]$'
     ) THEN
    RETURN pg_catalog.jsonb_build_object('error', 'invalid_author_phone');
  END IF;

  v_actor_key := 'user:' || v_user_id::text;

  v_rate_key := 'question_submission:' || pg_catalog.md5(v_actor_key);

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_rate_key, 0)
  );

  SELECT pg_catalog.count(*)
    INTO v_recent_count
  FROM public.rate_limit_events AS events
  WHERE events.limit_key = v_rate_key
    AND events.created_at > pg_catalog.now() - interval '24 hours';

  IF v_recent_count >= 5 THEN
    RETURN pg_catalog.jsonb_build_object('error', 'rate_limited');
  END IF;

  INSERT INTO public.rate_limit_events (limit_key)
  VALUES (v_rate_key);

  INSERT INTO public.questions (
    title,
    body,
    category_id,
    is_anonymous,
    author_name,
    author_phone,
    user_id,
    status
  )
  VALUES (
    v_title,
    v_body,
    p_category_id,
    v_is_anonymous,
    v_author_name,
    v_author_phone,
    v_user_id,
    'pending'::public.moderation_status
  );

  RETURN pg_catalog.jsonb_build_object('success', true);
END;
$function$;

CREATE OR REPLACE FUNCTION private.submit_answer_impl(
  p_question_id uuid,
  p_body text,
  p_author_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_body text := pg_catalog.btrim(COALESCE(p_body, ''));
  v_author_name text;
  v_user_id uuid := auth.uid();
  v_actor_key text;
  v_rate_key text;
  v_recent_count bigint;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('error', 'auth_required');
  END IF;

  -- p_author_name is kept for signature compatibility and ignored: the public name
  -- always comes from the signed-in account.
  v_author_name := private.viewer_public_name(v_user_id);

  IF NOT EXISTS (
    SELECT 1
    FROM public.app_settings AS settings
    WHERE settings.id = 1
      AND settings.features -> 'community_qa' = 'true'::jsonb
  ) THEN
    RETURN pg_catalog.jsonb_build_object('error', 'feature_disabled');
  END IF;

  IF p_question_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.questions AS q
    WHERE q.id = p_question_id
      AND q.status = 'approved'::public.moderation_status
      AND q.deleted_at IS NULL
  ) THEN
    RETURN pg_catalog.jsonb_build_object('error', 'question_unavailable');
  END IF;

  IF pg_catalog.char_length(v_body) NOT BETWEEN 5 AND 2000 THEN
    RETURN pg_catalog.jsonb_build_object('error', 'invalid_body');
  END IF;

  v_actor_key := 'user:' || v_user_id::text;

  v_rate_key := 'answer_submission:' || pg_catalog.md5(v_actor_key);

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_rate_key, 0)
  );

  SELECT pg_catalog.count(*)
    INTO v_recent_count
  FROM public.rate_limit_events AS events
  WHERE events.limit_key = v_rate_key
    AND events.created_at > pg_catalog.now() - interval '24 hours';

  IF v_recent_count >= 10 THEN
    RETURN pg_catalog.jsonb_build_object('error', 'rate_limited');
  END IF;

  INSERT INTO public.rate_limit_events (limit_key)
  VALUES (v_rate_key);

  INSERT INTO public.answers (
    question_id,
    doctor_id,
    author_name,
    user_id,
    body,
    status
  )
  VALUES (
    p_question_id,
    NULL,
    v_author_name,
    v_user_id,
    v_body,
    'pending'::public.moderation_status
  );

  RETURN pg_catalog.jsonb_build_object('success', true);
END;
$function$;
