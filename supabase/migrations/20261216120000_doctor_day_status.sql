-- Today's status for a doctor: "running late" or "not sitting today".
-- One row per doctor and date. Only today (IST) can be set; a row for a past
-- date is simply ignored by readers, so the status expires on its own.
--
-- "Not sitting today" also cancels the doctor's remaining weekly sessions of
-- today through the ordinary cancel exceptions (marked note = 'day_off'), so the
-- schedule page and the public "open now" logic stay consistent. Undoing it
-- removes exactly those cancels.

CREATE TABLE public.doctor_day_status (
  doctor_id    uuid NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  on_date      date NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('late', 'off')),
  late_minutes smallint,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (doctor_id, on_date),
  CONSTRAINT doctor_day_status_shape CHECK (
    (kind = 'late' AND late_minutes IN (15, 30, 60, 90))
    OR (kind = 'off' AND late_minutes IS NULL)
  )
);

ALTER TABLE public.doctor_day_status ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.doctor_day_status FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.doctor_day_status TO anon, authenticated;

CREATE POLICY doctor_day_status_owner_read ON public.doctor_day_status FOR SELECT TO authenticated
  USING (doctor_id IN (SELECT a.doctor_id FROM public.doctor_accounts a WHERE a.user_id = (SELECT auth.uid())));
-- Public: only for doctors a visitor may already see (the doctors policy carries the verified/visible rules).
CREATE POLICY doctor_day_status_public_read ON public.doctor_day_status FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.doctors d WHERE d.id = doctor_id));

CREATE OR REPLACE FUNCTION private.doctor_set_day_status_impl(p_kind text, p_late_minutes int)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
  v_ist timestamp := now() AT TIME ZONE 'Asia/Kolkata';
  v_today date := v_ist::date;
  v_now_min int := (extract(hour FROM v_ist) * 60 + extract(minute FROM v_ist))::int;
  v_remaining int;
  v_custom int;
  v_existing text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;
  IF p_kind IS NULL OR p_kind NOT IN ('late', 'off') THEN
    RAISE EXCEPTION 'invalid_kind';
  END IF;
  IF p_kind = 'late' AND (p_late_minutes IS NULL OR p_late_minutes NOT IN (15, 30, 60, 90)) THEN
    RAISE EXCEPTION 'invalid_minutes';
  END IF;

  PERFORM 1 FROM public.doctors WHERE id = v_doc FOR UPDATE;

  SELECT s.kind INTO v_existing FROM public.doctor_day_status s WHERE s.doctor_id = v_doc AND s.on_date = v_today;
  IF v_existing = 'off' THEN
    -- Setting "off" again changes nothing; "late" needs the day-off undone first.
    IF p_kind = 'off' THEN
      RETURN;
    END IF;
    RAISE EXCEPTION 'already_off';
  END IF;

  -- A status only makes sense while a session of today has not ended yet.
  SELECT count(*) INTO v_remaining
    FROM private.effective_intervals(v_doc, v_today, NULL, NULL) i
   WHERE i.end_min > v_now_min;
  IF v_remaining = 0 THEN
    RAISE EXCEPTION 'no_sessions_left';
  END IF;

  IF p_kind = 'late' THEN
    INSERT INTO public.doctor_day_status (doctor_id, on_date, kind, late_minutes)
    VALUES (v_doc, v_today, 'late', p_late_minutes)
    ON CONFLICT (doctor_id, on_date) DO UPDATE SET kind = 'late', late_minutes = EXCLUDED.late_minutes, created_at = now();
  ELSE
    -- Extra or moved sessions of today are deliberate choices; refuse rather than silently delete them.
    SELECT count(*) INTO v_custom
      FROM public.chamber_session_exceptions x
     WHERE x.doctor_id = v_doc AND x.on_date = v_today AND x.kind IN ('add', 'change')
       AND x.end_min > v_now_min;
    IF v_custom > 0 THEN
      RAISE EXCEPTION 'has_custom_changes';
    END IF;

    INSERT INTO public.chamber_session_exceptions (doctor_id, on_date, kind, session_id, note)
    SELECT v_doc, v_today, 'cancel', s.id, 'day_off'
      FROM public.chamber_sessions s
      JOIN public.chambers c ON c.id = s.chamber_id AND c.deleted_at IS NULL AND c.is_active
     WHERE s.doctor_id = v_doc AND s.is_active
       AND s.weekday = extract(isodow FROM v_today)::int
       AND v_today BETWEEN s.effective_from AND s.effective_to
       AND s.end_min > v_now_min
       AND NOT EXISTS (SELECT 1 FROM public.chamber_session_exceptions x
                        WHERE x.session_id = s.id AND x.on_date = v_today);

    INSERT INTO public.doctor_day_status (doctor_id, on_date, kind, late_minutes)
    VALUES (v_doc, v_today, 'off', NULL)
    ON CONFLICT (doctor_id, on_date) DO UPDATE SET kind = 'off', late_minutes = NULL, created_at = now();
  END IF;

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_doc, v_uid, 'schedule', jsonb_build_object('op', 'day_status_' || p_kind, 'date', v_today, 'late_minutes', p_late_minutes));
END;
$function$;

CREATE OR REPLACE FUNCTION private.doctor_clear_day_status_impl()
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_doc uuid;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_kind text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT a.doctor_id INTO v_doc FROM public.doctor_accounts a WHERE a.user_id = v_uid;
  IF v_doc IS NULL THEN
    RAISE EXCEPTION 'no_doctor_profile';
  END IF;

  PERFORM 1 FROM public.doctors WHERE id = v_doc FOR UPDATE;

  DELETE FROM public.doctor_day_status WHERE doctor_id = v_doc AND on_date = v_today RETURNING kind INTO v_kind;
  IF v_kind IS NULL THEN
    RAISE EXCEPTION 'no_status';
  END IF;
  IF v_kind = 'off' THEN
    DELETE FROM public.chamber_session_exceptions
     WHERE doctor_id = v_doc AND on_date = v_today AND kind = 'cancel' AND note = 'day_off';
  END IF;

  INSERT INTO public.doctor_profile_revisions (doctor_id, actor_user_id, kind, changes)
  VALUES (v_doc, v_uid, 'schedule', jsonb_build_object('op', 'day_status_clear', 'date', v_today));
END;
$function$;

REVOKE ALL ON FUNCTION private.doctor_set_day_status_impl(text, int), private.doctor_clear_day_status_impl() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.doctor_set_day_status(p_kind text, p_late_minutes int DEFAULT NULL)
RETURNS void LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$ SELECT private.doctor_set_day_status_impl(p_kind, p_late_minutes); $function$;

CREATE OR REPLACE FUNCTION public.doctor_clear_day_status()
RETURNS void LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog
AS $function$ SELECT private.doctor_clear_day_status_impl(); $function$;

REVOKE ALL ON FUNCTION public.doctor_set_day_status(text, int), public.doctor_clear_day_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.doctor_set_day_status_impl(text, int), private.doctor_clear_day_status_impl(),
  public.doctor_set_day_status(text, int), public.doctor_clear_day_status() TO authenticated;
