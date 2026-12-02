-- #144: the admin Analytics page ranked doctors / searches / locations and drew the daily chart
-- from event queries capped at 5,000 rows, so on a busy 90-day range the lists were partial
-- while the headline cards (exact counts) were not. This function aggregates the whole selected
-- window inside the database and returns only the small grouped result.
--
-- Service role only: the admin app reads analytics through the service-role client. Search text
-- (metadata->>'query') is exposed here, so it must never be callable by anon / authenticated.

CREATE OR REPLACE FUNCTION public.admin_analytics_summary(p_since timestamptz, p_top integer DEFAULT 5)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    -- all events per UTC day, same bucketing the page used before
    'daily', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('date', d.day, 'count', d.n) ORDER BY d.day)
      FROM (
        SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, count(*) AS n
        FROM public.analytics_events
        WHERE created_at >= p_since
        GROUP BY 1
      ) d
    ), '[]'::jsonb),
    'top_doctors', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', t.entity_id, 'count', t.n) ORDER BY t.n DESC, t.entity_id)
      FROM (
        SELECT entity_id, count(*) AS n
        FROM public.analytics_events
        WHERE event_type = 'doctor_view' AND entity_type = 'doctor'
          AND entity_id IS NOT NULL AND created_at >= p_since
        GROUP BY entity_id
        ORDER BY n DESC, entity_id
        LIMIT least(greatest(p_top, 1), 50)
      ) t
    ), '[]'::jsonb),
    -- search text is compared case-insensitively and trimmed, so "Fever" and " fever " are one term
    'top_searches', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('query', t.q, 'count', t.n) ORDER BY t.n DESC, t.q)
      FROM (
        SELECT lower(btrim(left(metadata ->> 'query', 200))) AS q, count(*) AS n
        FROM public.analytics_events
        WHERE event_type = 'search' AND created_at >= p_since
          AND btrim(coalesce(metadata ->> 'query', '')) <> ''
        GROUP BY 1
        ORDER BY n DESC, q
        LIMIT least(greatest(p_top, 1), 50)
      ) t
    ), '[]'::jsonb),
    'top_locations', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', t.location_id, 'count', t.n) ORDER BY t.n DESC, t.location_id)
      FROM (
        SELECT location_id, count(*) AS n
        FROM public.analytics_events
        WHERE location_id IS NOT NULL AND created_at >= p_since
        GROUP BY location_id
        ORDER BY n DESC, location_id
        LIMIT least(greatest(p_top, 1), 50)
      ) t
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.admin_analytics_summary(timestamptz, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_analytics_summary(timestamptz, integer) TO service_role;
