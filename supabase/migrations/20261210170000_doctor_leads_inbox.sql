-- Doctor-owned access to patient contact requests.
-- The patient-side leads_own_read policy remains in place. This policy adds
-- only the rows belonging to the authenticated doctor_accounts owner and
-- deliberately hides leads that Admin has marked as spam.

DROP POLICY IF EXISTS leads_doctor_owner_read ON public.leads;
CREATE POLICY leads_doctor_owner_read
  ON public.leads
  FOR SELECT
  TO authenticated
  USING (
    status <> 'spam'::public.lead_status
    AND EXISTS (
      SELECT 1
      FROM public.doctor_accounts AS da
      WHERE da.doctor_id = leads.doctor_id
        AND da.user_id = (SELECT auth.uid())
    )
  );

-- Keep status transitions narrow: a doctor can move their own request from
-- new -> contacted -> completed. This is a contact-request workflow, not
-- appointment booking or confirmation. The existing status trigger sends a
-- patient notification when a signed-in patient is contacted or handled.

CREATE OR REPLACE FUNCTION private.doctor_update_lead_status_impl(
  p_lead_id uuid,
  p_next_status public.lead_status
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_current_status public.lead_status;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;

  IF p_lead_id IS NULL OR p_next_status IS NULL THEN
    RAISE EXCEPTION 'invalid_request';
  END IF;

  IF p_next_status NOT IN (
    'contacted'::public.lead_status,
    'completed'::public.lead_status
  ) THEN
    RAISE EXCEPTION 'invalid_status';
  END IF;

  SELECT l.status
    INTO v_current_status
  FROM public.leads AS l
  JOIN public.doctor_accounts AS da
    ON da.doctor_id = l.doctor_id
   AND da.user_id = v_user_id
  WHERE l.id = p_lead_id
  FOR UPDATE OF l;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Make retries safe after a network interruption.
  IF v_current_status = p_next_status THEN
    RETURN true;
  END IF;

  IF NOT (
    (v_current_status = 'new'::public.lead_status
      AND p_next_status = 'contacted'::public.lead_status)
    OR
    (v_current_status = 'contacted'::public.lead_status
      AND p_next_status = 'completed'::public.lead_status)
  ) THEN
    RETURN false;
  END IF;

  UPDATE public.leads
     SET status = p_next_status,
         contacted_at = CASE
           WHEN p_next_status = 'contacted'::public.lead_status
             THEN COALESCE(contacted_at, pg_catalog.now())
           ELSE contacted_at
         END
   WHERE id = p_lead_id;

  RETURN FOUND;
END;
$function$;

GRANT USAGE ON SCHEMA private TO authenticated;

REVOKE ALL ON FUNCTION private.doctor_update_lead_status_impl(uuid, public.lead_status)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.doctor_update_lead_status_impl(uuid, public.lead_status)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.doctor_update_lead_status(
  p_lead_id uuid,
  p_next_status public.lead_status
)
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
  SELECT private.doctor_update_lead_status_impl(p_lead_id, p_next_status);
$function$;

REVOKE ALL ON FUNCTION public.doctor_update_lead_status(uuid, public.lead_status)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.doctor_update_lead_status(uuid, public.lead_status)
  TO authenticated;
