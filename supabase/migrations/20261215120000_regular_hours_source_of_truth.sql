-- Regular weekly hours: one source of truth (issue #289, P1).
--
-- Canonical source: public.chamber_sessions rows (weekday, start/end minutes and
-- the seasonal effective_from / effective_to range), evaluated against the IST
-- calendar date at READ time. A session is a "regular" session only while
-- effective_from <= IST today <= effective_to. Therefore:
--   * a future season is not shown before its start date;
--   * an expired season disappears at the IST date boundary with no later edit
--     and no scheduled job needed to refresh anything.
--
-- chambers.schedule (jsonb) is a LEGACY write-time cache. The application no
-- longer reads it to display regular hours. It is still maintained (now with
-- both bounds, so it is exact at write time), but it can lag a date rollover by
-- design, which is exactly why it must not be displayed.

-- 1. Legacy cache: honour BOTH validity bounds at write time.
CREATE OR REPLACE FUNCTION private.sync_chamber_schedule(p_chamber uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $function$
DECLARE
  v_new jsonb;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'day', private.weekday_key(s.weekday::int),
           'open', private.minutes_to_hhmm(s.start_min::int),
           'close', private.minutes_to_hhmm(s.end_min::int)) ORDER BY s.weekday, s.start_min), '[]'::jsonb)
    INTO v_new
    FROM public.chamber_sessions s
   WHERE s.chamber_id = p_chamber AND s.is_active
     AND v_today BETWEEN s.effective_from AND s.effective_to;
  UPDATE public.chambers SET schedule = v_new WHERE id = p_chamber AND schedule IS DISTINCT FROM v_new;
END;
$function$;

-- 2. Public read of the regular sessions in effect today (IST), same visibility
--    rules as get_public_doctor_effective_schedule: verified, not hidden by the
--    doctor, chamber active and not deleted. Runs as the caller (RLS applies).
CREATE OR REPLACE FUNCTION public.get_public_chamber_regular_sessions(p_doctor_id uuid)
RETURNS TABLE (
  chamber_id uuid,
  weekday int,
  start_min int,
  end_min int,
  effective_from date,
  effective_to date
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
  SELECT s.chamber_id,
         s.weekday::int,
         s.start_min::int,
         s.end_min::int,
         s.effective_from,
         s.effective_to
    FROM public.doctors d
    JOIN public.chamber_sessions s
      ON s.doctor_id = d.id
     AND s.is_active
     AND (pg_catalog.now() AT TIME ZONE 'Asia/Kolkata')::date BETWEEN s.effective_from AND s.effective_to
    JOIN public.chambers c
      ON c.id = s.chamber_id
     AND c.doctor_id = d.id
     AND c.deleted_at IS NULL
     AND c.is_active
   WHERE p_doctor_id IS NOT NULL
     AND d.id = p_doctor_id
     AND d.deleted_at IS NULL
     AND d.verification_status = 'verified'
     AND NOT d.hidden_by_doctor
   ORDER BY s.chamber_id, s.weekday, s.start_min;
$function$;

REVOKE ALL ON FUNCTION public.get_public_chamber_regular_sessions(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_public_chamber_regular_sessions(uuid)
  TO anon, authenticated;
