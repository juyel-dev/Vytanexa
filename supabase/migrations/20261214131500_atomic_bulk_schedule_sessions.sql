-- Atomic multi-weekday creation for recurring doctor chamber sessions.
-- The whole operation validates and inserts inside one database transaction.
-- A conflict on any selected weekday rejects the entire operation.

CREATE OR REPLACE FUNCTION private.doctor_save_sessions_bulk_impl(
  p_chamber_id uuid,
  p_weekdays integer[],
  p_start text,
  p_end text
)
RETURNS uuid[]
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
  v_start int := private.hhmm_to_minutes(p_start);
  v_end int := private.hhmm_to_minutes(p_end);
  v_day_count int;
  v_distinct_days int;
  v_clash record;
  v_ids uuid[];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT a.doctor_id INTO v_doc
    FROM public.doctor_accounts a
   WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;

  IF p_weekdays IS NULL OR cardinality(p_weekdays) NOT BETWEEN 1 AND 7 THEN
    RAISE EXCEPTION 'invalid_weekdays';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(p_weekdays) AS d(weekday)
     WHERE d.weekday IS NULL OR d.weekday NOT BETWEEN 1 AND 7
  ) THEN
    RAISE EXCEPTION 'invalid_weekdays';
  END IF;
  v_day_count := cardinality(p_weekdays);
  SELECT count(DISTINCT d.weekday)::int INTO v_distinct_days
    FROM unnest(p_weekdays) AS d(weekday);
  IF v_distinct_days <> v_day_count THEN
    RAISE EXCEPTION 'invalid_weekdays';
  END IF;

  IF v_start IS NULL OR v_end IS NULL OR v_end <= v_start THEN
    RAISE EXCEPTION 'invalid_time_range';
  END IF;

  -- Match the lock used by doctor_save_session so concurrent writes serialize.
  PERFORM 1 FROM public.doctors WHERE id = v_doc FOR UPDATE;

  IF NOT EXISTS (
    SELECT 1 FROM public.chambers c
     WHERE c.id = p_chamber_id AND c.doctor_id = v_doc AND c.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'chamber_not_found';
  END IF;
  IF (
    SELECT count(*) FROM public.chamber_sessions s
     WHERE s.doctor_id = v_doc AND s.is_active
  ) + v_day_count > 300 THEN
    RAISE EXCEPTION 'too_many_sessions';
  END IF;

  SELECT s.id, c.chamber_name, s.start_min, s.end_min
    INTO v_clash
    FROM public.chamber_sessions s
    JOIN public.chambers c ON c.id = s.chamber_id
   WHERE s.doctor_id = v_doc
     AND s.is_active
     AND s.weekday = ANY(p_weekdays)
     AND int4range(s.start_min::int, s.end_min::int) && int4range(v_start, v_end)
   ORDER BY s.weekday, s.start_min
   LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'session_overlap' USING DETAIL = jsonb_build_object(
      'chamber_name', v_clash.chamber_name,
      'start', private.minutes_to_hhmm(v_clash.start_min::int),
      'end', private.minutes_to_hhmm(v_clash.end_min::int)
    )::text;
  END IF;

  BEGIN
    WITH inserted AS (
      INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min)
      SELECT v_doc, p_chamber_id, d.weekday::smallint, v_start::smallint, v_end::smallint
        FROM unnest(p_weekdays) AS d(weekday)
       ORDER BY d.weekday
      RETURNING id
    )
    SELECT array_agg(inserted.id) INTO v_ids FROM inserted;
  EXCEPTION WHEN exclusion_violation THEN
    RAISE EXCEPTION 'session_overlap';
  END;

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_doc, v_uid, 'schedule', jsonb_build_object(
    'op', 'session_bulk_create',
    'session_ids', to_jsonb(v_ids),
    'chamber_id', p_chamber_id,
    'weekdays', to_jsonb(p_weekdays),
    'start', p_start,
    'end', p_end
  ));

  RETURN v_ids;
END;
$function$;

CREATE OR REPLACE FUNCTION public.doctor_save_sessions_bulk(
  p_chamber_id uuid,
  p_weekdays integer[],
  p_start text,
  p_end text
)
RETURNS uuid[]
LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_save_sessions_bulk_impl(p_chamber_id, p_weekdays, p_start, p_end);
$function$;

REVOKE ALL ON FUNCTION
  private.doctor_save_sessions_bulk_impl(uuid, integer[], text, text),
  public.doctor_save_sessions_bulk(uuid, integer[], text, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION
  private.doctor_save_sessions_bulk_impl(uuid, integer[], text, text),
  public.doctor_save_sessions_bulk(uuid, integer[], text, text)
  TO authenticated;
