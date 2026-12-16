-- Planner (date-wise scheduling) support.
--
-- 1. A date-specific change can no longer be made in the past. Dates before
--    today were already rejected; today's sessions are now guarded by the clock
--    in IST too: an extra / moved session must still end after "now", and a
--    session that has already finished today can no longer be cancelled or moved.
-- 2. doctor_add_extra_sessions: add the same extra session on several dates in
--    one atomic call (all dates succeed or none does), used by the Planner tab.

CREATE OR REPLACE FUNCTION private.doctor_set_schedule_exception_impl(
  p_kind text, p_date date, p_session_id uuid, p_chamber_id uuid, p_start text, p_end text, p_note text)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
  v_ist timestamp := now() AT TIME ZONE 'Asia/Kolkata';
  v_today date := v_ist::date;
  v_now_min int := (extract(hour FROM v_ist) * 60 + extract(minute FROM v_ist))::int;
  v_start int := private.hhmm_to_minutes(p_start);
  v_end int := private.hhmm_to_minutes(p_end);
  v_note text := nullif(pg_catalog.btrim(p_note), '');
  v_session_end int;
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
  IF p_kind IS NULL OR p_kind NOT IN ('cancel', 'add', 'change') THEN
    RAISE EXCEPTION 'invalid_kind';
  END IF;
  IF p_date IS NULL OR p_date < v_today OR p_date > v_today + 366 THEN
    RAISE EXCEPTION 'invalid_date';
  END IF;
  IF v_note IS NOT NULL AND pg_catalog.char_length(v_note) > 200 THEN
    RAISE EXCEPTION 'invalid_note';
  END IF;

  PERFORM 1 FROM public.doctors WHERE id = v_doc FOR UPDATE;

  IF p_kind IN ('cancel', 'change') THEN
    SELECT s.end_min::int INTO v_session_end
      FROM public.chamber_sessions s
     WHERE s.id = p_session_id AND s.doctor_id = v_doc AND s.is_active
       AND s.weekday = extract(isodow FROM p_date)::int;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'session_not_on_date';
    END IF;
    IF p_date = v_today AND v_session_end <= v_now_min THEN
      RAISE EXCEPTION 'session_over';
    END IF;
  ELSIF p_session_id IS NOT NULL THEN
    RAISE EXCEPTION 'invalid_kind';
  END IF;

  IF p_kind IN ('add', 'change') THEN
    IF v_start IS NULL OR v_end IS NULL OR v_end <= v_start THEN
      RAISE EXCEPTION 'invalid_time_range';
    END IF;
    IF p_date = v_today AND v_end <= v_now_min THEN
      RAISE EXCEPTION 'time_in_past';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.chambers c WHERE c.id = p_chamber_id AND c.doctor_id = v_doc AND c.deleted_at IS NULL) THEN
      RAISE EXCEPTION 'chamber_not_found';
    END IF;
    SELECT i.chamber_name, i.start_min, i.end_min INTO v_clash
      FROM private.effective_intervals(v_doc, p_date, p_session_id, NULL) i
     WHERE int4range(i.start_min, i.end_min) && int4range(v_start, v_end)
     ORDER BY i.start_min LIMIT 1;
    IF FOUND THEN
      RAISE EXCEPTION 'session_overlap' USING DETAIL = jsonb_build_object(
        'chamber_name', v_clash.chamber_name,
        'start', private.minutes_to_hhmm(v_clash.start_min),
        'end', private.minutes_to_hhmm(v_clash.end_min))::text;
    END IF;
  ELSIF p_chamber_id IS NOT NULL OR p_start IS NOT NULL OR p_end IS NOT NULL THEN
    RAISE EXCEPTION 'invalid_kind';
  END IF;

  IF p_session_id IS NOT NULL THEN
    DELETE FROM public.chamber_session_exceptions WHERE session_id = p_session_id AND on_date = p_date;
  END IF;
  IF (SELECT count(*) FROM public.chamber_session_exceptions x WHERE x.doctor_id = v_doc AND x.on_date >= v_today) >= 400 THEN
    RAISE EXCEPTION 'too_many_exceptions';
  END IF;

  INSERT INTO public.chamber_session_exceptions (doctor_id, on_date, kind, session_id, chamber_id, start_min, end_min, note)
  VALUES (v_doc, p_date, p_kind, p_session_id,
          CASE WHEN p_kind = 'cancel' THEN NULL ELSE p_chamber_id END,
          CASE WHEN p_kind = 'cancel' THEN NULL ELSE v_start END,
          CASE WHEN p_kind = 'cancel' THEN NULL ELSE v_end END,
          v_note)
  RETURNING id INTO v_id;

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_doc, v_uid, 'schedule', jsonb_build_object('op', 'exception_' || p_kind, 'exception_id', v_id, 'date', p_date));
  RETURN v_id;
END;
$function$;

CREATE FUNCTION private.doctor_add_extra_sessions_impl(
  p_dates date[], p_chamber_id uuid, p_start text, p_end text, p_note text)
RETURNS uuid[]
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
  v_ist timestamp := now() AT TIME ZONE 'Asia/Kolkata';
  v_today date := v_ist::date;
  v_now_min int := (extract(hour FROM v_ist) * 60 + extract(minute FROM v_ist))::int;
  v_start int := private.hhmm_to_minutes(p_start);
  v_end int := private.hhmm_to_minutes(p_end);
  v_note text := nullif(pg_catalog.btrim(p_note), '');
  v_dates date[];
  v_date date;
  v_clash record;
  v_id uuid;
  v_ids uuid[] := '{}';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;

  IF p_dates IS NULL OR cardinality(p_dates) NOT BETWEEN 1 AND 31 OR EXISTS (SELECT 1 FROM unnest(p_dates) d WHERE d IS NULL) THEN
    RAISE EXCEPTION 'invalid_dates';
  END IF;
  SELECT array_agg(d ORDER BY d) INTO v_dates FROM (SELECT DISTINCT unnest(p_dates) AS d) x;
  IF v_dates[1] < v_today OR v_dates[cardinality(v_dates)] > v_today + 366 THEN
    RAISE EXCEPTION 'invalid_date';
  END IF;
  IF v_note IS NOT NULL AND pg_catalog.char_length(v_note) > 200 THEN
    RAISE EXCEPTION 'invalid_note';
  END IF;
  IF v_start IS NULL OR v_end IS NULL OR v_end <= v_start THEN
    RAISE EXCEPTION 'invalid_time_range';
  END IF;
  IF v_dates[1] = v_today AND v_end <= v_now_min THEN
    RAISE EXCEPTION 'time_in_past';
  END IF;

  PERFORM 1 FROM public.doctors WHERE id = v_doc FOR UPDATE;

  IF NOT EXISTS (SELECT 1 FROM public.chambers c WHERE c.id = p_chamber_id AND c.doctor_id = v_doc AND c.deleted_at IS NULL) THEN
    RAISE EXCEPTION 'chamber_not_found';
  END IF;
  IF (SELECT count(*) FROM public.chamber_session_exceptions x WHERE x.doctor_id = v_doc AND x.on_date >= v_today) + cardinality(v_dates) > 400 THEN
    RAISE EXCEPTION 'too_many_exceptions';
  END IF;

  FOREACH v_date IN ARRAY v_dates LOOP
    SELECT i.chamber_name, i.start_min, i.end_min INTO v_clash
      FROM private.effective_intervals(v_doc, v_date, NULL, NULL) i
     WHERE int4range(i.start_min, i.end_min) && int4range(v_start, v_end)
     ORDER BY i.start_min LIMIT 1;
    IF FOUND THEN
      RAISE EXCEPTION 'session_overlap' USING DETAIL = jsonb_build_object(
        'chamber_name', v_clash.chamber_name,
        'start', private.minutes_to_hhmm(v_clash.start_min),
        'end', private.minutes_to_hhmm(v_clash.end_min),
        'date', v_date)::text;
    END IF;
    INSERT INTO public.chamber_session_exceptions (doctor_id, on_date, kind, session_id, chamber_id, start_min, end_min, note)
    VALUES (v_doc, v_date, 'add', NULL, p_chamber_id, v_start, v_end, v_note)
    RETURNING id INTO v_id;
    v_ids := v_ids || v_id;
  END LOOP;

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_doc, v_uid, 'schedule', jsonb_build_object('op', 'exception_add_bulk', 'exception_ids', to_jsonb(v_ids), 'dates', to_jsonb(v_dates)));
  RETURN v_ids;
END;
$function$;

CREATE FUNCTION public.doctor_add_extra_sessions(
  p_dates date[], p_chamber_id uuid, p_start text, p_end text, p_note text)
RETURNS uuid[] LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$ SELECT private.doctor_add_extra_sessions_impl(p_dates, p_chamber_id, p_start, p_end, p_note); $function$;

REVOKE ALL ON FUNCTION
  private.doctor_add_extra_sessions_impl(date[], uuid, text, text, text),
  public.doctor_add_extra_sessions(date[], uuid, text, text, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION
  private.doctor_add_extra_sessions_impl(date[], uuid, text, text, text),
  public.doctor_add_extra_sessions(date[], uuid, text, text, text)
  TO authenticated;
