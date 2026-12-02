-- #144: analytics aggregates cover the whole window (> 5,000 events) and are service-role only.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(8);

INSERT INTO public.locations (id, type, slug) VALUES
  ('00000000-0000-4000-8000-0000000000a1', 'state', 'pgtap-analytics-loc-a'),
  ('00000000-0000-4000-8000-0000000000a2', 'state', 'pgtap-analytics-loc-b');

-- 5,100 views of doctor A, 7 of doctor B, all in the window
INSERT INTO public.analytics_events (event_type, entity_type, entity_id, location_id, created_at)
SELECT 'doctor_view', 'doctor', '00000000-0000-4000-8000-0000000000d1',
       '00000000-0000-4000-8000-0000000000a1', now() - interval '1 hour'
FROM generate_series(1, 5100);
INSERT INTO public.analytics_events (event_type, entity_type, entity_id, location_id, created_at)
SELECT 'doctor_view', 'doctor', '00000000-0000-4000-8000-0000000000d2',
       '00000000-0000-4000-8000-0000000000a2', now() - interval '1 hour'
FROM generate_series(1, 7);
-- an event outside the window must not count
INSERT INTO public.analytics_events (event_type, entity_type, entity_id, created_at)
VALUES ('doctor_view', 'doctor', '00000000-0000-4000-8000-0000000000d2', now() - interval '10 days');
-- searches: same term in different case / padding, one blank, one without a query
INSERT INTO public.analytics_events (event_type, metadata, created_at)
SELECT 'search', jsonb_build_object('query', CASE WHEN g % 2 = 0 THEN 'Pgtap Fever' ELSE '  pgtap fever ' END), now() - interval '1 hour'
FROM generate_series(1, 5002) g;
INSERT INTO public.analytics_events (event_type, metadata, created_at) VALUES
  ('search', '{"query": "   "}', now() - interval '1 hour'),
  ('search', '{}', now() - interval '1 hour');

CREATE TEMP TABLE _s AS
SELECT public.admin_analytics_summary(now() - interval '2 hours', 50) AS j;

SELECT is(
  (SELECT (e ->> 'count')::int FROM _s, jsonb_array_elements(j -> 'top_doctors') e
   WHERE e ->> 'id' = '00000000-0000-4000-8000-0000000000d1'),
  5100, 'doctor A count is exact beyond 5,000 rows');

SELECT is(
  (SELECT (e ->> 'count')::int FROM _s, jsonb_array_elements(j -> 'top_doctors') e
   WHERE e ->> 'id' = '00000000-0000-4000-8000-0000000000d2'),
  7, 'events outside the window are excluded');

SELECT is(
  (SELECT j -> 'top_doctors' -> 0 ->> 'id' FROM _s),
  '00000000-0000-4000-8000-0000000000d1', 'ranking puts the busiest doctor first');

SELECT is(
  (SELECT (e ->> 'count')::int FROM _s, jsonb_array_elements(j -> 'top_searches') e WHERE e ->> 'query' = 'pgtap fever'),
  5002, 'search terms are grouped case-insensitively and trimmed, beyond 5,000 rows');

SELECT is(
  (SELECT count(*)::int FROM _s, jsonb_array_elements(j -> 'top_searches') e WHERE btrim(e ->> 'query') = ''),
  0, 'blank searches are not ranked');

SELECT is(
  (SELECT (e ->> 'count')::int FROM _s, jsonb_array_elements(j -> 'top_locations') e
   WHERE e ->> 'id' = '00000000-0000-4000-8000-0000000000a1'),
  5100, 'location counts are exact beyond 5,000 rows');

SELECT is(
  (SELECT sum((e ->> 'count')::int)::int FROM _s, jsonb_array_elements(j -> 'daily') e),
  (SELECT count(*)::int FROM public.analytics_events WHERE created_at >= now() - interval '2 hours'),
  'daily buckets add up to every event in the window');

SELECT ok(
  NOT has_function_privilege('anon', 'public.admin_analytics_summary(timestamptz, integer)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.admin_analytics_summary(timestamptz, integer)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.admin_analytics_summary(timestamptz, integer)', 'EXECUTE'),
  'only service_role may execute the summary (it exposes search text)');

SELECT * FROM finish();
ROLLBACK;
