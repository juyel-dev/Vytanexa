-- Doctor request outcome ("patient came / did not come / not interested") and the
-- doctor's own weekly summary.
--
-- Outcomes are optional, private to the doctor, and never shown to patients: they live
-- in their own table with owner-only read and no direct writes, so nothing about them
-- can leak through the patient's leads_own_read policy.

CREATE TABLE public.lead_outcomes (
  lead_id   uuid PRIMARY KEY REFERENCES public.leads(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  outcome   text NOT NULL CHECK (outcome IN ('came', 'no_show', 'not_interested')),
  set_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX lead_outcomes_doctor_set_idx ON public.lead_outcomes (doctor_id, set_at DESC);

ALTER TABLE public.lead_outcomes ENABLE ROW LEVEL SECURITY;

CREATE POLICY lead_outcomes_owner_read ON public.lead_outcomes
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.doctor_accounts da
     WHERE da.doctor_id = lead_outcomes.doctor_id
       AND da.user_id = (SELECT auth.uid())
  ));

REVOKE ALL ON public.lead_outcomes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.lead_outcomes TO authenticated;

-- Set, change or clear (p_outcome NULL) the outcome of one of the caller's own requests.
-- Only a request that has already been contacted can get an outcome. Spam never can.
CREATE OR REPLACE FUNCTION private.doctor_set_lead_outcome_impl(p_lead_id uuid, p_outcome text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid    uuid := auth.uid();
  v_doctor uuid;
  v_status public.lead_status;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  IF p_lead_id IS NULL THEN
    RAISE EXCEPTION 'lead_not_found';
  END IF;
  IF p_outcome IS NOT NULL AND p_outcome NOT IN ('came', 'no_show', 'not_interested') THEN
    RAISE EXCEPTION 'invalid_outcome';
  END IF;

  SELECT l.doctor_id, l.status
    INTO v_doctor, v_status
    FROM public.leads l
    JOIN public.doctor_accounts da ON da.doctor_id = l.doctor_id AND da.user_id = v_uid
   WHERE l.id = p_lead_id
     AND l.status <> 'spam'::public.lead_status
   FOR UPDATE OF l;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'lead_not_found';
  END IF;

  IF p_outcome IS NULL THEN
    DELETE FROM public.lead_outcomes WHERE lead_id = p_lead_id;
    RETURN NULL;
  END IF;

  IF v_status NOT IN ('contacted'::public.lead_status, 'completed'::public.lead_status) THEN
    RAISE EXCEPTION 'not_contacted';
  END IF;

  INSERT INTO public.lead_outcomes (lead_id, doctor_id, outcome, set_at)
  VALUES (p_lead_id, v_doctor, p_outcome, pg_catalog.now())
  ON CONFLICT (lead_id) DO UPDATE
     SET outcome = EXCLUDED.outcome, set_at = EXCLUDED.set_at;

  RETURN p_outcome;
END;
$function$;

CREATE OR REPLACE FUNCTION public.doctor_set_lead_outcome(p_lead_id uuid, p_outcome text)
RETURNS text
LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_set_lead_outcome_impl(p_lead_id, p_outcome);
$function$;

-- The doctor's last seven IST calendar days (today included), in one pass.
-- Only counts the app actually records are returned; the page hides what is unknown.
CREATE OR REPLACE FUNCTION private.get_my_weekly_summary_impl()
RETURNS TABLE (
  new_requests         integer,
  answered             integer,
  median_reply_minutes integer,
  outcomes_recorded    integer,
  came                 integer,
  total_requests       integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  WITH me AS (
    SELECT da.doctor_id,
           ((pg_catalog.date_trunc('day', pg_catalog.now() AT TIME ZONE 'Asia/Kolkata') - interval '6 days')
              AT TIME ZONE 'Asia/Kolkata') AS since
      FROM public.doctor_accounts da
     WHERE auth.uid() IS NOT NULL AND da.user_id = auth.uid()
  ),
  l AS (
    SELECT l.created_at, l.contacted_at
      FROM public.leads l JOIN me ON me.doctor_id = l.doctor_id
     WHERE l.status <> 'spam'::public.lead_status
  ),
  o AS (
    SELECT lo.outcome
      FROM public.lead_outcomes lo JOIN me ON me.doctor_id = lo.doctor_id
     WHERE lo.set_at >= me.since
  )
  SELECT
    (SELECT count(*)::integer FROM l, me WHERE l.created_at >= me.since),
    (SELECT count(*)::integer FROM l, me WHERE l.contacted_at >= me.since),
    (SELECT pg_catalog.round(pg_catalog.percentile_cont(0.5) WITHIN GROUP (
              ORDER BY EXTRACT(epoch FROM (l.contacted_at - l.created_at)) / 60.0))::integer
       FROM l, me WHERE l.created_at >= me.since AND l.contacted_at IS NOT NULL),
    (SELECT count(*)::integer FROM o),
    (SELECT count(*)::integer FROM o WHERE o.outcome = 'came'),
    (SELECT count(*)::integer FROM l)
  FROM me;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_weekly_summary()
RETURNS TABLE (
  new_requests integer, answered integer, median_reply_minutes integer,
  outcomes_recorded integer, came integer, total_requests integer
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog
AS $function$
  SELECT * FROM private.get_my_weekly_summary_impl();
$function$;

REVOKE ALL ON FUNCTION
  private.doctor_set_lead_outcome_impl(uuid, text), public.doctor_set_lead_outcome(uuid, text),
  private.get_my_weekly_summary_impl(), public.get_my_weekly_summary()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION
  private.doctor_set_lead_outcome_impl(uuid, text), public.doctor_set_lead_outcome(uuid, text),
  private.get_my_weekly_summary_impl(), public.get_my_weekly_summary()
  TO authenticated;
