-- Follow-up to #211. Closing public INSERT on analytics_events also broke two routes that still
-- wrote to it directly:
--   * POST /api/account/data-export-request (the "Download my data" request) -> now a real queue
--   * POST /api/search tracking                                              -> now uses the signed RPC
-- Export requests get their own table instead of hiding in analytics, so they can be worked
-- through, marked done, and removed with the account.

CREATE TABLE IF NOT EXISTS public.data_export_requests (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'fulfilled', 'declined')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  handled_at   timestamptz,
  note         text
);
CREATE UNIQUE INDEX IF NOT EXISTS data_export_requests_one_pending
  ON public.data_export_requests (user_id) WHERE status = 'pending';

ALTER TABLE public.data_export_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.data_export_requests FROM PUBLIC, anon, authenticated;

-- Requests already logged as analytics events keep their place in the queue.
INSERT INTO public.data_export_requests (user_id, requested_at)
SELECT DISTINCT ON (e.user_id) e.user_id, e.created_at
FROM public.analytics_events e
JOIN auth.users u ON u.id = e.user_id
WHERE e.event_type = 'data_export_request' AND e.user_id IS NOT NULL
ORDER BY e.user_id, e.created_at DESC
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.request_data_export()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_n   integer;
BEGIN
  IF v_uid IS NULL THEN
    RETURN 'unauthenticated';
  END IF;
  INSERT INTO public.data_export_requests (user_id) VALUES (v_uid)
  ON CONFLICT (user_id) WHERE status = 'pending' DO NOTHING;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN CASE WHEN v_n = 1 THEN 'created' ELSE 'already_pending' END;
END;
$$;
REVOKE ALL ON FUNCTION public.request_data_export() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_data_export() TO authenticated;
