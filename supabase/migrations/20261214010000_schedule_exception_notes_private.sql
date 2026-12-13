-- A doctor's one-day note ("conference", "unwell") must not be readable by other users.
-- The table keeps a public-read policy (so public pages can later show "not available on this date"),
-- but the note column is no longer selectable by anon/authenticated. The owner reads it through an RPC.

REVOKE SELECT ON public.chamber_session_exceptions FROM anon, authenticated;
GRANT SELECT (id, doctor_id, on_date, kind, session_id, chamber_id, start_min, end_min, created_at)
  ON public.chamber_session_exceptions TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.get_my_schedule_exceptions_impl(p_from date, p_to date)
RETURNS TABLE (id uuid, on_date date, kind text, session_id uuid, chamber_id uuid, start_min smallint, end_min smallint, note text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog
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
    RETURN;
  END IF;
  RETURN QUERY
    SELECT x.id, x.on_date, x.kind, x.session_id, x.chamber_id, x.start_min, x.end_min, x.note
      FROM public.chamber_session_exceptions x
     WHERE x.doctor_id = v_doc AND x.on_date BETWEEN p_from AND p_to
     ORDER BY x.on_date, x.start_min NULLS FIRST;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_schedule_exceptions(p_from date, p_to date)
RETURNS TABLE (id uuid, on_date date, kind text, session_id uuid, chamber_id uuid, start_min smallint, end_min smallint, note text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog
AS $function$ SELECT * FROM private.get_my_schedule_exceptions_impl(p_from, p_to); $function$;

REVOKE ALL ON FUNCTION private.get_my_schedule_exceptions_impl(date, date), public.get_my_schedule_exceptions(date, date)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.get_my_schedule_exceptions_impl(date, date), public.get_my_schedule_exceptions(date, date)
  TO authenticated;
