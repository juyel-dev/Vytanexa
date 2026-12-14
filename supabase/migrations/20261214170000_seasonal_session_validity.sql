-- Seasonal validity for recurring weekly sessions.
--
-- Doctors typically practise on a fixed routine for a season (2-3 months) and
-- then change it. chamber_sessions rows now carry an effective date range:
-- a session only applies on dates between effective_from and effective_to
-- (inclusive). The sentinel bounds 1900-01-01 / 9999-12-31 mean "unbounded",
-- which is also the default every existing row receives, so current behaviour
-- is unchanged for ongoing routines.
--
-- The doctor-wide overlap exclusion constraint becomes date-aware: the same
-- weekday and time may repeat in a later season as long as the effective
-- ranges do not overlap. Date-specific exceptions are untouched.

ALTER TABLE public.chamber_sessions
  ADD COLUMN effective_from date NOT NULL DEFAULT DATE '1900-01-01',
  ADD COLUMN effective_to date NOT NULL DEFAULT DATE '9999-12-31',
  ADD CONSTRAINT chamber_sessions_validity_range CHECK (effective_to >= effective_from);

ALTER TABLE public.chamber_sessions DROP CONSTRAINT chamber_sessions_no_overlap;
ALTER TABLE public.chamber_sessions ADD CONSTRAINT chamber_sessions_no_overlap EXCLUDE USING gist (
  doctor_id extensions.gist_uuid_ops WITH =,
  weekday   extensions.gist_int2_ops WITH =,
  (int4range(start_min::int, end_min::int)) WITH &&,
  (daterange(effective_from, effective_to, '[]')) WITH &&
) WHERE (is_active);

-- The doctor's intervals on a date after weekly sessions and exceptions are applied.
CREATE OR REPLACE FUNCTION private.effective_intervals(p_doc uuid, p_date date, p_ignore_session uuid, p_ignore_exception uuid)
RETURNS TABLE (chamber_id uuid, chamber_name text, start_min int, end_min int)
LANGUAGE sql STABLE SET search_path = pg_catalog
AS $function$
  SELECT s.chamber_id, c.chamber_name, s.start_min::int, s.end_min::int
    FROM public.chamber_sessions s
    JOIN public.chambers c ON c.id = s.chamber_id AND c.deleted_at IS NULL
   WHERE s.doctor_id = p_doc AND s.is_active
     AND s.weekday = extract(isodow FROM p_date)::int
     AND p_date BETWEEN s.effective_from AND s.effective_to
     AND s.id IS DISTINCT FROM p_ignore_session
     AND NOT EXISTS (SELECT 1 FROM public.chamber_session_exceptions x
                      WHERE x.session_id = s.id AND x.on_date = p_date AND x.kind IN ('cancel', 'change'))
  UNION ALL
  SELECT x.chamber_id, c.chamber_name, x.start_min::int, x.end_min::int
    FROM public.chamber_session_exceptions x
    JOIN public.chambers c ON c.id = x.chamber_id AND c.deleted_at IS NULL
   WHERE x.doctor_id = p_doc AND x.on_date = p_date AND x.kind IN ('add', 'change')
     AND x.id IS DISTINCT FROM p_ignore_exception
     AND (x.session_id IS NULL OR x.session_id IS DISTINCT FROM p_ignore_session);
$function$;

-- Legacy schedule cache: keep seasons that have not ended yet.
CREATE OR REPLACE FUNCTION private.sync_chamber_schedule(p_chamber uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $function$
DECLARE
  v_new jsonb;
BEGIN
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'day', private.weekday_key(s.weekday::int),
           'open', private.minutes_to_hhmm(s.start_min::int),
           'close', private.minutes_to_hhmm(s.end_min::int)) ORDER BY s.weekday, s.start_min), '[]'::jsonb)
    INTO v_new
    FROM public.chamber_sessions s
   WHERE s.chamber_id = p_chamber AND s.is_active
     AND s.effective_to >= (now() AT TIME ZONE 'Asia/Kolkata')::date;
  UPDATE public.chambers SET schedule = v_new WHERE id = p_chamber AND schedule IS DISTINCT FROM v_new;
END;
$function$;

DROP FUNCTION IF EXISTS public.doctor_save_session(uuid, uuid, int, text, text);
DROP FUNCTION IF EXISTS private.doctor_save_session_impl(uuid, uuid, int, text, text);

CREATE FUNCTION private.doctor_save_session_impl(
  p_session_id uuid, p_chamber_id uuid, p_weekday int, p_start text, p_end text,
  p_effective_from date DEFAULT DATE '1900-01-01',
  p_effective_to date DEFAULT DATE '9999-12-31')
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
  v_start int := private.hhmm_to_minutes(p_start);
  v_end int := private.hhmm_to_minutes(p_end);
  v_clash record;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;
  IF p_weekday IS NULL OR p_weekday NOT BETWEEN 1 AND 7 THEN
    RAISE EXCEPTION 'invalid_weekday';
  END IF;
  IF v_start IS NULL OR v_end IS NULL OR v_end <= v_start THEN
    RAISE EXCEPTION 'invalid_time_range';
  END IF;
  IF p_effective_to < p_effective_from THEN
    RAISE EXCEPTION 'invalid_date_range';
  END IF;

  PERFORM 1 FROM public.doctors WHERE id = v_doc FOR UPDATE;

  IF NOT EXISTS (SELECT 1 FROM public.chambers c WHERE c.id = p_chamber_id AND c.doctor_id = v_doc AND c.deleted_at IS NULL) THEN
    RAISE EXCEPTION 'chamber_not_found';
  END IF;
  IF p_session_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.chamber_sessions s WHERE s.id = p_session_id AND s.doctor_id = v_doc AND s.is_active) THEN
    RAISE EXCEPTION 'session_not_found';
  END IF;

  SELECT s.id, c.chamber_name, s.start_min, s.end_min INTO v_clash
    FROM public.chamber_sessions s JOIN public.chambers c ON c.id = s.chamber_id
   WHERE s.doctor_id = v_doc AND s.is_active AND s.weekday = p_weekday
     AND s.id IS DISTINCT FROM p_session_id
     AND int4range(s.start_min::int, s.end_min::int) && int4range(v_start, v_end)
     AND s.effective_from <= p_effective_to AND s.effective_to >= p_effective_from
   ORDER BY s.start_min LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'session_overlap' USING DETAIL = jsonb_build_object(
      'chamber_name', v_clash.chamber_name,
      'start', private.minutes_to_hhmm(v_clash.start_min::int),
      'end', private.minutes_to_hhmm(v_clash.end_min::int))::text;
  END IF;

  BEGIN
    IF p_session_id IS NULL THEN
      IF (SELECT count(*) FROM public.chamber_sessions s WHERE s.doctor_id = v_doc AND s.is_active) >= 300 THEN
        RAISE EXCEPTION 'too_many_sessions';
      END IF;
      INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
      VALUES (v_doc, p_chamber_id, p_weekday, v_start, v_end, p_effective_from, p_effective_to) RETURNING id INTO v_id;
    ELSE
      UPDATE public.chamber_sessions
         SET chamber_id = p_chamber_id, weekday = p_weekday, start_min = v_start, end_min = v_end,
             effective_from = p_effective_from, effective_to = p_effective_to
       WHERE id = p_session_id RETURNING id INTO v_id;
    END IF;
  EXCEPTION WHEN exclusion_violation THEN
    RAISE EXCEPTION 'session_overlap';
  END;

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_doc, v_uid, 'schedule', jsonb_build_object(
    'op', CASE WHEN p_session_id IS NULL THEN 'session_create' ELSE 'session_update' END,
    'session_id', v_id, 'chamber_id', p_chamber_id, 'weekday', p_weekday, 'start', p_start, 'end', p_end,
    'effective_from', p_effective_from, 'effective_to', p_effective_to));
  RETURN v_id;
END;
$function$;

CREATE FUNCTION public.doctor_save_session(
  p_session_id uuid, p_chamber_id uuid, p_weekday int, p_start text, p_end text,
  p_effective_from date DEFAULT DATE '1900-01-01',
  p_effective_to date DEFAULT DATE '9999-12-31')
RETURNS uuid LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$ SELECT private.doctor_save_session_impl(p_session_id, p_chamber_id, p_weekday, p_start, p_end, p_effective_from, p_effective_to); $function$;

DROP FUNCTION IF EXISTS public.doctor_save_sessions_bulk(uuid, integer[], text, text);
DROP FUNCTION IF EXISTS private.doctor_save_sessions_bulk_impl(uuid, integer[], text, text);

CREATE FUNCTION private.doctor_save_sessions_bulk_impl(
  p_chamber_id uuid,
  p_weekdays integer[],
  p_start text,
  p_end text,
  p_effective_from date DEFAULT DATE '1900-01-01',
  p_effective_to date DEFAULT DATE '9999-12-31'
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
  IF p_effective_to < p_effective_from THEN
    RAISE EXCEPTION 'invalid_date_range';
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
     AND s.effective_from <= p_effective_to AND s.effective_to >= p_effective_from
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
      INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
      SELECT v_doc, p_chamber_id, d.weekday::smallint, v_start::smallint, v_end::smallint, p_effective_from, p_effective_to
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
    'end', p_end,
    'effective_from', p_effective_from,
    'effective_to', p_effective_to
  ));

  RETURN v_ids;
END;
$function$;

CREATE FUNCTION public.doctor_save_sessions_bulk(
  p_chamber_id uuid,
  p_weekdays integer[],
  p_start text,
  p_end text,
  p_effective_from date DEFAULT DATE '1900-01-01',
  p_effective_to date DEFAULT DATE '9999-12-31'
)
RETURNS uuid[]
LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_save_sessions_bulk_impl(p_chamber_id, p_weekdays, p_start, p_end, p_effective_from, p_effective_to);
$function$;

REVOKE ALL ON FUNCTION
  private.doctor_save_session_impl(uuid, uuid, int, text, text, date, date),
  public.doctor_save_session(uuid, uuid, int, text, text, date, date),
  private.doctor_save_sessions_bulk_impl(uuid, integer[], text, text, date, date),
  public.doctor_save_sessions_bulk(uuid, integer[], text, text, date, date)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION
  private.doctor_save_session_impl(uuid, uuid, int, text, text, date, date),
  public.doctor_save_session(uuid, uuid, int, text, text, date, date),
  private.doctor_save_sessions_bulk_impl(uuid, integer[], text, text, date, date),
  public.doctor_save_sessions_bulk(uuid, integer[], text, text, date, date)
  TO authenticated;

-- Public effective schedule: a weekly session only appears inside its validity range.
CREATE OR REPLACE FUNCTION public.get_public_doctor_effective_schedule(
  p_doctor_ids uuid[],
  p_from date,
  p_to date
)
RETURNS TABLE (
  doctor_id uuid,
  on_date date,
  chamber_id uuid,
  chamber_name text,
  start_min int,
  end_min int,
  source text,
  is_available boolean,
  related_chamber_name text,
  related_start_min int,
  related_end_min int
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
  WITH bounds AS (
    SELECT p_doctor_ids AS doctor_ids, p_from AS from_date, p_to AS to_date
     WHERE p_doctor_ids IS NOT NULL
       AND pg_catalog.cardinality(p_doctor_ids) BETWEEN 1 AND 50
       AND p_from IS NOT NULL
       AND p_to IS NOT NULL
       AND p_from >= (pg_catalog.now() AT TIME ZONE 'Asia/Kolkata')::date
       AND p_to >= p_from
       AND p_to <= p_from + 30
  ),
  visible_doctors AS (
    SELECT d.id
      FROM public.doctors d
      JOIN bounds b ON d.id = ANY (b.doctor_ids)
     WHERE d.deleted_at IS NULL
       AND d.verification_status = 'verified'
       AND NOT d.hidden_by_doctor
  ),
  days AS (
    SELECT series.day_value::date AS on_date
      FROM bounds b
      CROSS JOIN LATERAL pg_catalog.generate_series(
        b.from_date::timestamp,
        b.to_date::timestamp,
        interval '1 day'
      ) AS series(day_value)
  ),
  weekly AS (
    SELECT vd.id AS doctor_id,
           day.on_date,
           s.chamber_id,
           c.chamber_name,
           s.start_min::int AS start_min,
           s.end_min::int AS end_min,
           'weekly'::text AS source,
           true AS is_available,
           NULL::text AS related_chamber_name,
           NULL::int AS related_start_min,
           NULL::int AS related_end_min
      FROM visible_doctors vd
      CROSS JOIN days day
      JOIN public.chamber_sessions s
        ON s.doctor_id = vd.id
       AND s.is_active
       AND s.weekday = extract(isodow FROM day.on_date)::int
       AND day.on_date BETWEEN s.effective_from AND s.effective_to
      JOIN public.chambers c
        ON c.id = s.chamber_id
       AND c.doctor_id = vd.id
       AND c.deleted_at IS NULL
       AND c.is_active
     WHERE NOT EXISTS (
       SELECT 1
         FROM public.chamber_session_exceptions x
        WHERE x.doctor_id = vd.id
          AND x.session_id = s.id
          AND x.on_date = day.on_date
          AND x.kind IN ('cancel', 'change')
     )
  ),
  cancelled AS (
    SELECT vd.id AS doctor_id,
           day.on_date,
           s.chamber_id,
           c.chamber_name,
           s.start_min::int AS start_min,
           s.end_min::int AS end_min,
           'cancelled'::text AS source,
           false AS is_available,
           NULL::text AS related_chamber_name,
           NULL::int AS related_start_min,
           NULL::int AS related_end_min
      FROM visible_doctors vd
      CROSS JOIN days day
      JOIN public.chamber_sessions s
        ON s.doctor_id = vd.id
       AND s.is_active
       AND s.weekday = extract(isodow FROM day.on_date)::int
       AND day.on_date BETWEEN s.effective_from AND s.effective_to
      JOIN public.chambers c
        ON c.id = s.chamber_id
       AND c.doctor_id = vd.id
       AND c.deleted_at IS NULL
       AND c.is_active
      JOIN public.chamber_session_exceptions x
        ON x.doctor_id = vd.id
       AND x.session_id = s.id
       AND x.on_date = day.on_date
       AND x.kind = 'cancel'
  ),
  added AS (
    SELECT vd.id AS doctor_id,
           day.on_date,
           x.chamber_id,
           c.chamber_name,
           x.start_min::int AS start_min,
           x.end_min::int AS end_min,
           'added'::text AS source,
           true AS is_available,
           NULL::text AS related_chamber_name,
           NULL::int AS related_start_min,
           NULL::int AS related_end_min
      FROM visible_doctors vd
      CROSS JOIN days day
      JOIN public.chamber_session_exceptions x
        ON x.doctor_id = vd.id
       AND x.on_date = day.on_date
       AND x.kind = 'add'
      JOIN public.chambers c
        ON c.id = x.chamber_id
       AND c.doctor_id = vd.id
       AND c.deleted_at IS NULL
       AND c.is_active
  ),
  changed AS (
    SELECT vd.id AS doctor_id,
           day.on_date,
           x.chamber_id,
           c.chamber_name,
           x.start_min::int AS start_min,
           x.end_min::int AS end_min,
           'changed'::text AS source,
           true AS is_available,
           original_c.chamber_name AS related_chamber_name,
           original.start_min::int AS related_start_min,
           original.end_min::int AS related_end_min
      FROM visible_doctors vd
      CROSS JOIN days day
      JOIN public.chamber_session_exceptions x
        ON x.doctor_id = vd.id
       AND x.on_date = day.on_date
       AND x.kind = 'change'
      JOIN public.chamber_sessions original
        ON original.id = x.session_id
       AND original.doctor_id = vd.id
       AND original.is_active
       AND original.weekday = extract(isodow FROM day.on_date)::int
       AND day.on_date BETWEEN original.effective_from AND original.effective_to
      JOIN public.chambers c
        ON c.id = x.chamber_id
       AND c.doctor_id = vd.id
       AND c.deleted_at IS NULL
       AND c.is_active
      JOIN public.chambers original_c
        ON original_c.id = original.chamber_id
       AND original_c.doctor_id = vd.id
       AND original_c.deleted_at IS NULL
       AND original_c.is_active
  ),
  moved AS (
    SELECT vd.id AS doctor_id,
           day.on_date,
           original.chamber_id,
           original_c.chamber_name,
           original.start_min::int AS start_min,
           original.end_min::int AS end_min,
           'moved'::text AS source,
           false AS is_available,
           new_c.chamber_name AS related_chamber_name,
           x.start_min::int AS related_start_min,
           x.end_min::int AS related_end_min
      FROM visible_doctors vd
      CROSS JOIN days day
      JOIN public.chamber_session_exceptions x
        ON x.doctor_id = vd.id
       AND x.on_date = day.on_date
       AND x.kind = 'change'
      JOIN public.chamber_sessions original
        ON original.id = x.session_id
       AND original.doctor_id = vd.id
       AND original.is_active
       AND original.weekday = extract(isodow FROM day.on_date)::int
       AND day.on_date BETWEEN original.effective_from AND original.effective_to
       AND x.chamber_id IS DISTINCT FROM original.chamber_id
      JOIN public.chambers original_c
        ON original_c.id = original.chamber_id
       AND original_c.doctor_id = vd.id
       AND original_c.deleted_at IS NULL
       AND original_c.is_active
      JOIN public.chambers new_c
        ON new_c.id = x.chamber_id
       AND new_c.doctor_id = vd.id
       AND new_c.deleted_at IS NULL
       AND new_c.is_active
  )
  SELECT * FROM weekly
  UNION ALL
  SELECT * FROM cancelled
  UNION ALL
  SELECT * FROM added
  UNION ALL
  SELECT * FROM changed
  UNION ALL
  SELECT * FROM moved
  ORDER BY on_date, start_min, end_min, chamber_id;
$function$;

REVOKE ALL ON FUNCTION public.get_public_doctor_effective_schedule(uuid[], date, date)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_public_doctor_effective_schedule(uuid[], date, date)
  TO anon, authenticated;
