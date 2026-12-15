-- Regular hours source of truth (#289): the public regular-sessions read and the
-- legacy cache honour BOTH validity bounds at the IST date boundary.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(9);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-000000000c01', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-rh-a@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000c11', 'pgtap-rh-cat', '{"en":"RH cat"}'::jsonb);
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000c12', 'state'::public.location_type, 'pgtap-rh-state', '{"en":"RH state"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-000000000c21', 'pgtap-rh-one', '00000000-0000-4000-8000-000000000c11', '{"en":"Regular"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source) VALUES
  ('00000000-0000-4000-8000-000000000c21', '00000000-0000-0000-0000-000000000c01', 'v1', 'invite');
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone) VALUES
  ('00000000-0000-4000-8000-000000000c31', '00000000-0000-4000-8000-000000000c21', 'RH A', '00000000-0000-4000-8000-000000000c12', '1 Road', '9876543210');

SELECT ok(has_function_privilege('anon', 'public.get_public_chamber_regular_sessions(uuid)', 'EXECUTE'), 'anon can read public regular sessions');
SELECT ok(NOT has_function_privilege('anon', 'private.sync_chamber_schedule(uuid)', 'EXECUTE'), 'anon cannot run the cache sync');

-- Three seasons on the same weekday/time: expired, current, future (IST dates).
CREATE TEMP TABLE _t AS SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date AS today;
INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
SELECT '00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c31', 1, 600, 780, today - 60, today - 1 FROM _t
UNION ALL
SELECT '00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c31', 1, 600, 780, today, today + 30 FROM _t
UNION ALL
SELECT '00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c31', 1, 600, 780, today + 31, today + 90 FROM _t;

SELECT is((SELECT count(*)::int FROM public.get_public_chamber_regular_sessions('00000000-0000-4000-8000-000000000c21')), 1,
  'only the season in effect today is a regular session (expired and future are excluded)');
SELECT is((SELECT effective_from FROM public.get_public_chamber_regular_sessions('00000000-0000-4000-8000-000000000c21')), (SELECT today FROM _t),
  'the season that started today is in effect on its first day (inclusive lower bound)');

-- The cache excludes future seasons, which the previous version leaked.
SELECT private.sync_chamber_schedule('00000000-0000-4000-8000-000000000c31');
SELECT is((SELECT jsonb_array_length(schedule) FROM public.chambers WHERE id = '00000000-0000-4000-8000-000000000c31'), 1,
  'legacy cache holds only the current season (no future-season leak)');

-- Date rollover without any write: the season ended yesterday -> nothing in effect, no edit needed.
DELETE FROM public.chamber_sessions WHERE doctor_id = '00000000-0000-4000-8000-000000000c21';
INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
SELECT '00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c31', 1, 600, 780, today - 40, today - 1 FROM _t;
SELECT is((SELECT count(*)::int FROM public.get_public_chamber_regular_sessions('00000000-0000-4000-8000-000000000c21')), 0,
  'after the end date the public read returns nothing without relying on a cache refresh');

-- Before the window: a session that starts tomorrow is not regular today.
DELETE FROM public.chamber_sessions WHERE doctor_id = '00000000-0000-4000-8000-000000000c21';
INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
SELECT '00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c31', 1, 600, 780, today + 1, today + 20 FROM _t;
SELECT is((SELECT count(*)::int FROM public.get_public_chamber_regular_sessions('00000000-0000-4000-8000-000000000c21')), 0,
  'a session starting tomorrow is not a regular session today');

-- Hidden chamber and hidden doctor are not public.
DELETE FROM public.chamber_sessions WHERE doctor_id = '00000000-0000-4000-8000-000000000c21';
INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
SELECT '00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c31', 1, 600, 780, today, today + 5 FROM _t;
UPDATE public.chambers SET is_active = false WHERE id = '00000000-0000-4000-8000-000000000c31';
SELECT is((SELECT count(*)::int FROM public.get_public_chamber_regular_sessions('00000000-0000-4000-8000-000000000c21')), 0,
  'a hidden chamber has no public regular sessions');
UPDATE public.chambers SET is_active = true WHERE id = '00000000-0000-4000-8000-000000000c31';
UPDATE public.doctors SET hidden_by_doctor = true WHERE id = '00000000-0000-4000-8000-000000000c21';
SELECT is((SELECT count(*)::int FROM public.get_public_chamber_regular_sessions('00000000-0000-4000-8000-000000000c21')), 0,
  'a hidden doctor has no public regular sessions');

SELECT * FROM finish();
ROLLBACK;
