-- #211 (step 2): close the direct anon write paths. Applied only after the web app
-- switched to record_analytics_event / submit_page_form (20261208130000).

-- ---- close the direct paths --------------------------------------------
DROP POLICY IF EXISTS analytics_public_insert ON public.analytics_events;
DROP POLICY IF EXISTS page_submissions_public_insert ON public.page_submissions;
REVOKE ALL ON public.analytics_events FROM anon, authenticated;
REVOKE ALL ON public.page_submissions FROM anon, authenticated;
