-- Doctor self-service editing (step 4a, database only).
--
-- * doctors.registration_unverified  the Verified badge is separate from public visibility:
--   changing the registration number keeps the profile public but removes the badge until an
--   admin re-verifies it.
-- * doctor_profile_revisions gets a review queue (needs_review / reviewed_*), used for changes
--   an admin should look at (name, qualifications, specialty, registration).
-- * Owner-only functions (private impl + SECURITY INVOKER public wrapper, as elsewhere):
--     get_my_doctor_profile()                full editable profile + chambers
--     doctor_update_profile(p_changes)       whitelisted, validated profile edit
--     doctor_save_chamber(p_id, p_data)      create or edit a chamber
--     doctor_delete_chamber(p_id)            soft delete a chamber
--   Nothing here writes the verification status, fees on the doctor row (derived from chambers),
--   featured flags, ratings, slug or soft-delete markers.

ALTER TABLE public.doctors
  ADD COLUMN IF NOT EXISTS registration_unverified boolean NOT NULL DEFAULT false;

ALTER TABLE public.doctor_profile_revisions
  ADD COLUMN IF NOT EXISTS needs_review boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reviewed_by  uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at  timestamptz;

CREATE INDEX IF NOT EXISTS idx_doctor_profile_revisions_review
  ON public.doctor_profile_revisions (created_at DESC)
  WHERE needs_review AND reviewed_at IS NULL;

-- Validation helpers ----------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.doctor_text_list(p_val jsonb, p_field text, p_max integer, p_len integer)
RETURNS text[]
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
DECLARE
  v_out text[] := '{}';
  v_item jsonb;
  v_text text;
BEGIN
  IF p_val IS NULL OR jsonb_typeof(p_val) = 'null' THEN
    RETURN '{}';
  END IF;
  IF jsonb_typeof(p_val) <> 'array' OR jsonb_array_length(p_val) > p_max THEN
    RAISE EXCEPTION 'invalid_%', p_field;
  END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_val) LOOP
    IF jsonb_typeof(v_item) <> 'string' THEN
      RAISE EXCEPTION 'invalid_%', p_field;
    END IF;
    v_text := pg_catalog.btrim(v_item #>> '{}');
    IF v_text = '' OR pg_catalog.char_length(v_text) > p_len THEN
      RAISE EXCEPTION 'invalid_%', p_field;
    END IF;
    IF NOT (v_text = ANY (v_out)) THEN
      v_out := v_out || v_text;
    END IF;
  END LOOP;
  RETURN v_out;
END;
$function$;

-- Merges {"en": "...", "bn": "..."} into the stored translations. An empty string or null
-- removes that language. Language keys are 2-3 lowercase letters.
CREATE OR REPLACE FUNCTION private.doctor_merge_translations(p_old jsonb, p_new jsonb, p_field text, p_len integer)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
DECLARE
  v_out jsonb := COALESCE(p_old, '{}'::jsonb);
  v_key text;
  v_val jsonb;
  v_text text;
BEGIN
  IF p_new IS NULL OR jsonb_typeof(p_new) <> 'object' THEN
    RAISE EXCEPTION 'invalid_%', p_field;
  END IF;
  FOR v_key, v_val IN SELECT key, value FROM jsonb_each(p_new) LOOP
    IF v_key !~ '^[a-z]{2,3}$' THEN
      RAISE EXCEPTION 'invalid_%', p_field;
    END IF;
    IF jsonb_typeof(v_val) = 'null' THEN
      v_text := '';
    ELSIF jsonb_typeof(v_val) = 'string' THEN
      v_text := pg_catalog.btrim(v_val #>> '{}');
    ELSE
      RAISE EXCEPTION 'invalid_%', p_field;
    END IF;
    IF pg_catalog.char_length(v_text) > p_len THEN
      RAISE EXCEPTION 'invalid_%', p_field;
    END IF;
    IF v_text = '' THEN
      v_out := v_out - v_key;
    ELSE
      v_out := v_out || jsonb_build_object(v_key, v_text);
    END IF;
  END LOOP;
  RETURN v_out;
END;
$function$;

-- Phone-like value: null, or 8-15 digits with an optional leading +. Spaces and dashes are removed.
CREATE OR REPLACE FUNCTION private.doctor_phone(p_val jsonb, p_field text)
RETURNS text
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
DECLARE
  v_text text;
BEGIN
  IF p_val IS NULL OR jsonb_typeof(p_val) = 'null' THEN
    RETURN NULL;
  END IF;
  IF jsonb_typeof(p_val) <> 'string' THEN
    RAISE EXCEPTION 'invalid_%', p_field;
  END IF;
  v_text := pg_catalog.regexp_replace(p_val #>> '{}', '[ -]', '', 'g');
  IF v_text !~ '^\+?[0-9]{8,15}$' THEN
    RAISE EXCEPTION 'invalid_%', p_field;
  END IF;
  RETURN v_text;
END;
$function$;

-- Own profile -------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.get_my_doctor_profile_impl()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT jsonb_build_object(
    'doctor', jsonb_build_object(
      'id', d.id,
      'slug', d.slug,
      'name_translations', d.name_translations,
      'bio_translations', d.bio_translations,
      'photo_url', d.photo_url,
      'category_id', d.category_id,
      'degree', to_jsonb(d.degree),
      'expertise_tags', to_jsonb(d.expertise_tags),
      'treats_conditions', to_jsonb(d.treats_conditions),
      'languages', to_jsonb(d.languages),
      'experience_years', d.experience_years,
      'whatsapp_number', d.whatsapp_number,
      'registration_no', d.registration_no,
      'registration_council', d.registration_council,
      'verification_status', d.verification_status,
      'registration_unverified', d.registration_unverified,
      'hidden_by_doctor', d.hidden_by_doctor
    ),
    'chambers', COALESCE((
      SELECT jsonb_agg(to_jsonb(c) - 'deleted_at' ORDER BY c.display_order, c.created_at)
        FROM public.chambers c
       WHERE c.doctor_id = d.id AND c.deleted_at IS NULL
    ), '[]'::jsonb)
  )
    FROM public.doctor_accounts a
    JOIN public.doctors d ON d.id = a.doctor_id
   WHERE auth.uid() IS NOT NULL AND a.user_id = auth.uid() AND d.deleted_at IS NULL;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_doctor_profile()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.get_my_doctor_profile_impl();
$function$;

-- The dashboard summary also reports the badge state.
DROP FUNCTION IF EXISTS public.get_my_doctor_home();
DROP FUNCTION IF EXISTS private.get_my_doctor_home_impl();

CREATE FUNCTION private.get_my_doctor_home_impl()
RETURNS TABLE (
  doctor_id uuid,
  slug text,
  hidden_by_doctor boolean,
  verification_status public.verification_status,
  registration_unverified boolean,
  name_translations jsonb,
  photo_url text,
  bio_translations jsonb,
  degree text[],
  expertise_tags text[],
  languages text[],
  experience_years integer,
  view_count integer,
  chamber_count integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT d.id, d.slug, d.hidden_by_doctor, d.verification_status, d.registration_unverified,
         d.name_translations, d.photo_url, d.bio_translations, d.degree, d.expertise_tags,
         d.languages, d.experience_years, d.view_count,
         (SELECT count(*)::integer FROM public.chambers c
           WHERE c.doctor_id = d.id AND c.deleted_at IS NULL AND c.is_active)
    FROM public.doctor_accounts a
    JOIN public.doctors d ON d.id = a.doctor_id
   WHERE auth.uid() IS NOT NULL AND a.user_id = auth.uid() AND d.deleted_at IS NULL;
$function$;

CREATE FUNCTION public.get_my_doctor_home()
RETURNS TABLE (
  doctor_id uuid,
  slug text,
  hidden_by_doctor boolean,
  verification_status public.verification_status,
  registration_unverified boolean,
  name_translations jsonb,
  photo_url text,
  bio_translations jsonb,
  degree text[],
  expertise_tags text[],
  languages text[],
  experience_years integer,
  view_count integer,
  chamber_count integer
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT * FROM private.get_my_doctor_home_impl();
$function$;

-- Profile edit ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.doctor_update_profile_impl(p_changes jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
  d public.doctors%ROWTYPE;
  v_old jsonb;
  v_new jsonb;
  v_key text;
  v_val jsonb;
  v_text text;
  v_changed text[] := '{}';
  v_before jsonb := '{}'::jsonb;
  v_after jsonb := '{}'::jsonb;
  v_review boolean;
  v_reg_changed boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;
  IF p_changes IS NULL OR jsonb_typeof(p_changes) <> 'object' THEN
    RAISE EXCEPTION 'invalid_changes';
  END IF;

  SELECT * INTO d FROM public.doctors WHERE id = v_doc AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;
  v_old := to_jsonb(d);

  FOR v_key, v_val IN SELECT key, value FROM jsonb_each(p_changes) LOOP
    CASE v_key
      WHEN 'name_translations' THEN
        d.name_translations := private.doctor_merge_translations(d.name_translations, v_val, 'name_translations', 120);
        IF d.name_translations = '{}'::jsonb THEN
          RAISE EXCEPTION 'invalid_name_translations';
        END IF;
      WHEN 'bio_translations' THEN
        d.bio_translations := private.doctor_merge_translations(d.bio_translations, v_val, 'bio_translations', 2000);
      WHEN 'degree' THEN
        d.degree := private.doctor_text_list(v_val, 'degree', 10, 60);
      WHEN 'expertise_tags' THEN
        d.expertise_tags := private.doctor_text_list(v_val, 'expertise_tags', 20, 60);
      WHEN 'treats_conditions' THEN
        d.treats_conditions := private.doctor_text_list(v_val, 'treats_conditions', 20, 60);
      WHEN 'languages' THEN
        d.languages := private.doctor_text_list(v_val, 'languages', 10, 30);
      WHEN 'experience_years' THEN
        IF jsonb_typeof(v_val) = 'null' THEN
          d.experience_years := NULL;
        ELSIF jsonb_typeof(v_val) = 'number'
              AND (v_val #>> '{}') ~ '^[0-9]{1,2}$'
              AND (v_val #>> '{}')::integer <= 80 THEN
          d.experience_years := (v_val #>> '{}')::integer;
        ELSE
          RAISE EXCEPTION 'invalid_experience_years';
        END IF;
      WHEN 'category_id' THEN
        IF jsonb_typeof(v_val) <> 'string'
           OR (v_val #>> '{}') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
          RAISE EXCEPTION 'invalid_category_id';
        END IF;
        d.category_id := (v_val #>> '{}')::uuid;
        IF NOT EXISTS (SELECT 1 FROM public.categories c WHERE c.id = d.category_id) THEN
          RAISE EXCEPTION 'invalid_category_id';
        END IF;
      WHEN 'whatsapp_number' THEN
        d.whatsapp_number := private.doctor_phone(v_val, 'whatsapp_number');
      WHEN 'registration_no' THEN
        IF jsonb_typeof(v_val) <> 'string' THEN
          RAISE EXCEPTION 'invalid_registration_no';
        END IF;
        v_text := pg_catalog.btrim(v_val #>> '{}');
        IF pg_catalog.char_length(v_text) < 3 OR pg_catalog.char_length(v_text) > 60 THEN
          RAISE EXCEPTION 'invalid_registration_no';
        END IF;
        d.registration_no := v_text;
      WHEN 'registration_council' THEN
        IF jsonb_typeof(v_val) = 'null' THEN
          d.registration_council := NULL;
        ELSIF jsonb_typeof(v_val) = 'string'
              AND pg_catalog.char_length(pg_catalog.btrim(v_val #>> '{}')) BETWEEN 1 AND 120 THEN
          d.registration_council := pg_catalog.btrim(v_val #>> '{}');
        ELSE
          RAISE EXCEPTION 'invalid_registration_council';
        END IF;
      ELSE
        RAISE EXCEPTION 'unknown_field';
    END CASE;
  END LOOP;

  v_new := to_jsonb(d);
  FOR v_key IN SELECT key FROM jsonb_each(p_changes) LOOP
    IF (v_old -> v_key) IS DISTINCT FROM (v_new -> v_key) THEN
      v_changed := v_changed || v_key;
      v_before := v_before || jsonb_build_object(v_key, v_old -> v_key);
      v_after := v_after || jsonb_build_object(v_key, v_new -> v_key);
    END IF;
  END LOOP;

  IF cardinality(v_changed) = 0 THEN
    RETURN jsonb_build_object('changed', '[]'::jsonb, 'needs_review', false);
  END IF;

  -- A different registration number (case aside) means the badge must be earned again.
  IF v_changed && ARRAY['registration_no', 'registration_council'] THEN
    v_reg_changed :=
      pg_catalog.lower(COALESCE(v_old ->> 'registration_no', '')) IS DISTINCT FROM pg_catalog.lower(COALESCE(v_new ->> 'registration_no', ''))
      OR pg_catalog.lower(COALESCE(v_old ->> 'registration_council', '')) IS DISTINCT FROM pg_catalog.lower(COALESCE(v_new ->> 'registration_council', ''));
  END IF;

  v_review := v_changed && ARRAY['name_translations', 'degree', 'category_id', 'registration_no', 'registration_council'];

  UPDATE public.doctors SET
    name_translations = d.name_translations,
    bio_translations = d.bio_translations,
    degree = d.degree,
    expertise_tags = d.expertise_tags,
    treats_conditions = d.treats_conditions,
    languages = d.languages,
    experience_years = d.experience_years,
    category_id = d.category_id,
    whatsapp_number = d.whatsapp_number,
    registration_no = d.registration_no,
    registration_council = d.registration_council,
    registration_unverified = registration_unverified OR v_reg_changed
  WHERE id = v_doc;

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes, needs_review)
  VALUES (v_doc, v_uid, 'profile', jsonb_build_object('before', v_before, 'after', v_after, 'badge_removed', v_reg_changed), v_review);

  RETURN jsonb_build_object('changed', to_jsonb(v_changed), 'needs_review', v_review);
END;
$function$;

CREATE OR REPLACE FUNCTION public.doctor_update_profile(p_changes jsonb)
RETURNS jsonb
LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_update_profile_impl(p_changes);
$function$;

-- Chambers ----------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.doctor_save_chamber_impl(p_chamber_id uuid, p_data jsonb)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
  c public.chambers%ROWTYPE;
  v_old jsonb;
  v_key text;
  v_val jsonb;
  v_text text;
  v_slot jsonb;
  v_slots jsonb;
  v_id uuid;
  v_creating boolean := p_chamber_id IS NULL;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;
  IF p_data IS NULL OR jsonb_typeof(p_data) <> 'object' THEN
    RAISE EXCEPTION 'invalid_changes';
  END IF;

  -- Serialise this doctor's chamber edits (limit check, primary flag).
  PERFORM 1 FROM public.doctors WHERE id = v_doc FOR UPDATE;

  IF v_creating THEN
    IF (SELECT count(*) FROM public.chambers x WHERE x.doctor_id = v_doc AND x.deleted_at IS NULL) >= 10 THEN
      RAISE EXCEPTION 'too_many_chambers';
    END IF;
    c.doctor_id := v_doc;
    c.is_active := true;
    c.is_primary := false;
    c.display_order := 0;
  ELSE
    SELECT * INTO c FROM public.chambers x
     WHERE x.id = p_chamber_id AND x.doctor_id = v_doc AND x.deleted_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'chamber_not_found';
    END IF;
    v_old := to_jsonb(c);
  END IF;

  FOR v_key, v_val IN SELECT key, value FROM jsonb_each(p_data) LOOP
    CASE v_key
      WHEN 'chamber_name' THEN
        IF jsonb_typeof(v_val) <> 'string' THEN RAISE EXCEPTION 'invalid_chamber_name'; END IF;
        v_text := pg_catalog.btrim(v_val #>> '{}');
        IF pg_catalog.char_length(v_text) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'invalid_chamber_name'; END IF;
        c.chamber_name := v_text;
      WHEN 'address_line' THEN
        IF jsonb_typeof(v_val) <> 'string' THEN RAISE EXCEPTION 'invalid_address_line'; END IF;
        v_text := pg_catalog.btrim(v_val #>> '{}');
        IF pg_catalog.char_length(v_text) NOT BETWEEN 1 AND 300 THEN RAISE EXCEPTION 'invalid_address_line'; END IF;
        c.address_line := v_text;
      WHEN 'location_id' THEN
        IF jsonb_typeof(v_val) <> 'string'
           OR (v_val #>> '{}') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
          RAISE EXCEPTION 'invalid_location_id';
        END IF;
        c.location_id := (v_val #>> '{}')::uuid;
        IF NOT EXISTS (SELECT 1 FROM public.locations l WHERE l.id = c.location_id) THEN
          RAISE EXCEPTION 'invalid_location_id';
        END IF;
      WHEN 'latitude' THEN
        IF jsonb_typeof(v_val) = 'null' THEN
          c.latitude := NULL;
        ELSIF jsonb_typeof(v_val) = 'number' AND (v_val #>> '{}') ~ '^-?[0-9]{1,2}(\.[0-9]+)?$'
              AND abs((v_val #>> '{}')::numeric) <= 90 THEN
          c.latitude := (v_val #>> '{}')::numeric;
        ELSE
          RAISE EXCEPTION 'invalid_coordinates';
        END IF;
      WHEN 'longitude' THEN
        IF jsonb_typeof(v_val) = 'null' THEN
          c.longitude := NULL;
        ELSIF jsonb_typeof(v_val) = 'number' AND (v_val #>> '{}') ~ '^-?[0-9]{1,3}(\.[0-9]+)?$'
              AND abs((v_val #>> '{}')::numeric) <= 180 THEN
          c.longitude := (v_val #>> '{}')::numeric;
        ELSE
          RAISE EXCEPTION 'invalid_coordinates';
        END IF;
      WHEN 'map_link' THEN
        IF jsonb_typeof(v_val) = 'null' THEN
          c.map_link := NULL;
        ELSIF jsonb_typeof(v_val) = 'string'
              AND pg_catalog.btrim(v_val #>> '{}') ~ '^https://[^[:space:]]{4,480}$' THEN
          c.map_link := pg_catalog.btrim(v_val #>> '{}');
        ELSE
          RAISE EXCEPTION 'invalid_map_link';
        END IF;
      WHEN 'phone' THEN
        c.phone := private.doctor_phone(v_val, 'phone');
      WHEN 'whatsapp_number' THEN
        c.whatsapp_number := private.doctor_phone(v_val, 'whatsapp_number');
      WHEN 'consultation_fee' THEN
        IF jsonb_typeof(v_val) = 'null' THEN
          c.consultation_fee := NULL;
        ELSIF jsonb_typeof(v_val) = 'number' AND (v_val #>> '{}') ~ '^[0-9]{1,6}(\.[0-9]{1,2})?$' THEN
          c.consultation_fee := (v_val #>> '{}')::numeric;
        ELSE
          RAISE EXCEPTION 'invalid_consultation_fee';
        END IF;
      WHEN 'schedule' THEN
        IF jsonb_typeof(v_val) = 'null' THEN
          c.schedule := NULL;
        ELSIF jsonb_typeof(v_val) = 'array' AND jsonb_array_length(v_val) <= 14 THEN
          v_slots := '[]'::jsonb;
          FOR v_slot IN SELECT value FROM jsonb_array_elements(v_val) LOOP
            IF jsonb_typeof(v_slot) <> 'object'
               OR (v_slot ->> 'day') IS NULL OR NOT ((v_slot ->> 'day') = ANY (ARRAY['mon','tue','wed','thu','fri','sat','sun']))
               OR (v_slot ->> 'open') IS NULL OR (v_slot ->> 'open') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
               OR (v_slot ->> 'close') IS NULL OR (v_slot ->> 'close') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
               OR (v_slot ->> 'open') >= (v_slot ->> 'close') THEN
              RAISE EXCEPTION 'invalid_schedule';
            END IF;
            v_slots := v_slots || jsonb_build_array(jsonb_build_object(
              'day', v_slot ->> 'day', 'open', v_slot ->> 'open', 'close', v_slot ->> 'close'));
          END LOOP;
          c.schedule := v_slots;
        ELSE
          RAISE EXCEPTION 'invalid_schedule';
        END IF;
      WHEN 'is_primary' THEN
        IF jsonb_typeof(v_val) <> 'boolean' THEN RAISE EXCEPTION 'invalid_is_primary'; END IF;
        c.is_primary := (v_val #>> '{}')::boolean;
      WHEN 'is_active' THEN
        IF jsonb_typeof(v_val) <> 'boolean' THEN RAISE EXCEPTION 'invalid_is_active'; END IF;
        c.is_active := (v_val #>> '{}')::boolean;
      WHEN 'display_order' THEN
        IF jsonb_typeof(v_val) <> 'number' OR (v_val #>> '{}') !~ '^[0-9]{1,2}$' THEN
          RAISE EXCEPTION 'invalid_display_order';
        END IF;
        c.display_order := (v_val #>> '{}')::integer;
      ELSE
        RAISE EXCEPTION 'unknown_field';
    END CASE;
  END LOOP;

  IF (c.latitude IS NULL) <> (c.longitude IS NULL) THEN
    RAISE EXCEPTION 'invalid_coordinates';
  END IF;
  IF c.chamber_name IS NULL OR c.address_line IS NULL OR c.location_id IS NULL THEN
    RAISE EXCEPTION 'missing_required';
  END IF;

  IF NOT v_creating AND v_old IS NOT DISTINCT FROM to_jsonb(c) THEN
    RETURN c.id;
  END IF;

  IF c.is_primary THEN
    UPDATE public.chambers SET is_primary = false
     WHERE doctor_id = v_doc AND is_primary AND id IS DISTINCT FROM c.id;
  END IF;

  IF v_creating THEN
    INSERT INTO public.chambers (doctor_id, chamber_name, location_id, address_line, latitude, longitude,
                                 map_link, phone, whatsapp_number, schedule, consultation_fee,
                                 is_primary, display_order, is_active)
    VALUES (v_doc, c.chamber_name, c.location_id, c.address_line, c.latitude, c.longitude,
            c.map_link, c.phone, c.whatsapp_number, c.schedule, c.consultation_fee,
            c.is_primary, c.display_order, c.is_active)
    RETURNING id INTO v_id;
    INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
    VALUES (v_doc, v_uid, 'chamber', jsonb_build_object('op', 'create', 'chamber_id', v_id, 'after', p_data));
  ELSE
    UPDATE public.chambers SET
      chamber_name = c.chamber_name, location_id = c.location_id, address_line = c.address_line,
      latitude = c.latitude, longitude = c.longitude, map_link = c.map_link, phone = c.phone,
      whatsapp_number = c.whatsapp_number, schedule = c.schedule, consultation_fee = c.consultation_fee,
      is_primary = c.is_primary, display_order = c.display_order, is_active = c.is_active
    WHERE id = c.id;
    v_id := c.id;
    INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
    VALUES (v_doc, v_uid, 'chamber', jsonb_build_object('op', 'update', 'chamber_id', v_id, 'after', p_data));
  END IF;

  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.doctor_save_chamber(p_chamber_id uuid, p_data jsonb)
RETURNS uuid
LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_save_chamber_impl(p_chamber_id, p_data);
$function$;

CREATE OR REPLACE FUNCTION private.doctor_delete_chamber_impl(p_chamber_id uuid)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;
  UPDATE public.chambers
     SET deleted_at = now(), is_active = false, is_primary = false
   WHERE id = p_chamber_id AND doctor_id = v_doc AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chamber_not_found';
  END IF;
  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_doc, v_uid, 'chamber', jsonb_build_object('op', 'delete', 'chamber_id', p_chamber_id));
END;
$function$;

CREATE OR REPLACE FUNCTION public.doctor_delete_chamber(p_chamber_id uuid)
RETURNS void
LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_delete_chamber_impl(p_chamber_id);
$function$;

-- Privileges --------------------------------------------------------------------------------

REVOKE ALL ON FUNCTION
  private.doctor_text_list(jsonb, text, integer, integer),
  private.doctor_merge_translations(jsonb, jsonb, text, integer),
  private.doctor_phone(jsonb, text)
  FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION
  private.get_my_doctor_profile_impl(), public.get_my_doctor_profile(),
  private.get_my_doctor_home_impl(), public.get_my_doctor_home(),
  private.doctor_update_profile_impl(jsonb), public.doctor_update_profile(jsonb),
  private.doctor_save_chamber_impl(uuid, jsonb), public.doctor_save_chamber(uuid, jsonb),
  private.doctor_delete_chamber_impl(uuid), public.doctor_delete_chamber(uuid)
  FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  private.get_my_doctor_profile_impl(), public.get_my_doctor_profile(),
  private.get_my_doctor_home_impl(), public.get_my_doctor_home(),
  private.doctor_update_profile_impl(jsonb), public.doctor_update_profile(jsonb),
  private.doctor_save_chamber_impl(uuid, jsonb), public.doctor_save_chamber(uuid, jsonb),
  private.doctor_delete_chamber_impl(uuid), public.doctor_delete_chamber(uuid)
  TO authenticated;
