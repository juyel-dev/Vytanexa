-- Regular hours source of truth (#289): the public regular-sessions read and the
-- legacy cache honour BOTH validity bounds at the IST date boundary.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(8);

INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000c11', 'pgtap-rh-cat', '{"en":"RH cat"}'::jsonb);
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000c12', 'state'::public.location_type, 'pgtap-rh-state', '{"en":"RH state"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status, hidden_by_doctor) VALUES
  ('00000000-0000-4000-8000-000000000c21', 'pgtap-rh-one', '00000000-0000-4000-8000-000000000c11', '{"en":"Regular"}'::jsonb, 'verified'::public.verification_status, false),
  ('00000000-0000-4000-8000-000000000c22', 'pgtap-rh-hidden', '00000000-0000-4000-8000-000000000c11', '{"en":"Hidden doctor"}'::jsonb, 'verified'::public.verification_status, true);
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone, is_active) VALUES
  ('00000000-0000-4000-8000-000000000c31', '00000000-0000-4000-8000-000000000c21', 'RH A', '00000000-0000-4000-8000-000000000c12', '1 Road', '9876543210', true),
  ('00000000-0000-4000-8000-000000000c32', '00000000-0000-4000-8000-000000000c21', 'RH hidden chamber', '00000000-0000-4000-8000-000000000c12', '2 Road', '9876543211', false),
  ('00000000-0000-4000-8000-000000000c33', '00000000-0000-4000-8000-000000000c22', 'RH hidden doctor chamber', '00000000-0000-4000-8000-000000000c12', '3 Road', '9876543212', true);

CREATE TEMP TABLE _t AS SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date AS d0;

SELECT ok(has_function_privilege('anon', 'public.get_public_chamber_regular_sessions(uuid)', 'EXECUTE'), 'anon can read public regular sessions');

-- Three seasons on the same weekday/time (expired, current, future), disjoint so the overlap rule allows them.
INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
SELECT '00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c31', 1, 600, 780, d0 - 60, d0 - 1 FROM _t;
INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
SELECT '00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c31', 1, 600, 780, d0, d0 + 30 FROM _t;
INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
SELECT '00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c31', 1, 600, 780, d0 + 31, d0 + 90 FROM _t;

SELECT is((SELECT count(*)::int FROM public.get_public_chamber_regular_sessions('00000000-0000-4000-8000-000000000c21')), 1,
  'only the season in effect today is a regular session (expired and future are excluded)');
SELECT is((SELECT min(effective_from) FROM public.get_public_chamber_regular_sessions('00000000-0000-4000-8000-000000000c21')), (SELECT d0 FROM _t),
  'a season that starts today is already in effect (inclusive lower bound)');

SELECT is((SELECT jsonb_array_length(schedule) FROM public.chambers WHERE id = '00000000-0000-4000-8000-000000000c31'), 1,
  'legacy cache holds only the current season (no future-season leak)');

-- The season ended yesterday: nothing in effect, and no edit was needed to get there.
DELETE FROM public.chamber_sessions WHERE chamber_id = '00000000-0000-4000-8000-000000000c31';
INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
SELECT '00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c31', 1, 600, 780, d0 - 40, d0 - 1 FROM _t;
SELECT is((SELECT count(*)::int FROM public.get_public_chamber_regular_sessions('00000000-0000-4000-8000-000000000c21')), 0,
  'after the end date the public read returns nothing without relying on a cache refresh');

-- A session starting tomorrow is not regular today.
DELETE FROM public.chamber_sessions WHERE chamber_id = '00000000-0000-4000-8000-000000000c31';
INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
SELECT '00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c31', 1, 600, 780, d0 + 1, d0 + 20 FROM _t;
SELECT is((SELECT count(*)::int FROM public.get_public_chamber_regular_sessions('00000000-0000-4000-8000-000000000c21')), 0,
  'a session starting tomorrow is not a regular session today');

-- A session in effect today but in a hidden chamber, and one of a hidden doctor, are not public.
DELETE FROM public.chamber_sessions WHERE chamber_id = '00000000-0000-4000-8000-000000000c31';
INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
SELECT '00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c32', 2, 600, 780, d0 - 1, d0 + 20 FROM _t;
INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
SELECT '00000000-0000-4000-8000-000000000c22', '00000000-0000-4000-8000-000000000c33', 2, 600, 780, d0 - 1, d0 + 20 FROM _t;
SELECT is((SELECT count(*)::int FROM public.get_public_chamber_regular_sessions('00000000-0000-4000-8000-000000000c21')), 0,
  'a hidden chamber has no public regular sessions');
SELECT is((SELECT count(*)::int FROM public.get_public_chamber_regular_sessions('00000000-0000-4000-8000-000000000c22')), 0,
  'a hidden doctor has no public regular sessions');

SELECT * FROM finish();
ROLLBACK;
