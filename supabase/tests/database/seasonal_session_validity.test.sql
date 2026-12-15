-- Seasonal validity: a weekly session only applies inside its effective date
-- range, the same weekday/time may repeat in a later season, and both the
-- doctor resolver and the public resolver honour the range.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(11);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-000000000b01', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-sv-a@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000b11', 'pgtap-sv-cat', '{"en":"SV cat"}'::jsonb);
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000b12', 'state'::public.location_type, 'pgtap-sv-state', '{"en":"SV state"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-000000000b21', 'pgtap-sv-one', '00000000-0000-4000-8000-000000000b11', '{"en":"Seasonal"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source) VALUES
  ('00000000-0000-4000-8000-000000000b21', '00000000-0000-0000-0000-000000000b01', 'v1', 'invite');
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone) VALUES
  ('00000000-0000-4000-8000-000000000b31', '00000000-0000-4000-8000-000000000b21', 'Season A', '00000000-0000-4000-8000-000000000b12', '1 Road', '9876543210'),
  ('00000000-0000-4000-8000-000000000b32', '00000000-0000-4000-8000-000000000b21', 'Season B', '00000000-0000-4000-8000-000000000b12', '2 Road', '9876543211');

SELECT ok(NOT has_function_privilege('anon', 'public.doctor_save_session(uuid, uuid, int, text, text, date, date)', 'EXECUTE'), 'anon cannot save a session');

-- Next Monday that is at least a week away (IST), like the foundation tests.
CREATE TEMP TABLE _d AS
  SELECT ((now() AT TIME ZONE 'Asia/Kolkata')::date + ((8 - extract(isodow FROM (now() AT TIME ZONE 'Asia/Kolkata')::date)::int) % 7) + 7) AS monday;
GRANT SELECT ON _d TO authenticated;

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000b01', true);

SELECT lives_ok(
  $$SELECT public.doctor_save_session(NULL, '00000000-0000-4000-8000-000000000b31', 1, '10:00', '13:00',
      (SELECT monday FROM _d), (SELECT monday + 13 FROM _d))$$,
  'season 1 session is created with a validity range');
SELECT lives_ok(
  $$SELECT public.doctor_save_session(NULL, '00000000-0000-4000-8000-000000000b32', 1, '10:00', '13:00',
      (SELECT monday + 28 FROM _d), (SELECT monday + 55 FROM _d))$$,
  'same weekday and time in a disjoint later season is allowed');
SELECT throws_ok(
  $$SELECT public.doctor_save_session(NULL, '00000000-0000-4000-8000-000000000b31', 1, '12:00', '14:00',
      (SELECT monday + 7 FROM _d), (SELECT monday + 14 FROM _d))$$,
  'P0001', 'session_overlap', 'an overlapping range on the same weekday is rejected');
SELECT throws_ok(
  $$SELECT public.doctor_save_session(NULL, '00000000-0000-4000-8000-000000000b31', 2, '10:00', '11:00',
      (SELECT monday + 14 FROM _d), (SELECT monday FROM _d))$$,
  'P0001', 'invalid_date_range', 'end date before start date is rejected');
SELECT lives_ok(
  $$SELECT public.doctor_save_sessions_bulk('00000000-0000-4000-8000-000000000b31', ARRAY[2,3], '09:00', '10:00',
      (SELECT monday + 28 FROM _d), (SELECT monday + 55 FROM _d))$$,
  'bulk create accepts a validity range');
SELECT is(
  (SELECT count(*)::int FROM public.chamber_sessions
    WHERE doctor_id = '00000000-0000-4000-8000-000000000b21'
      AND weekday IN (2,3) AND start_min = 540 AND end_min = 600 AND is_active),
  2, 'bulk seasonal create inserts every selected weekday');

SELECT is(
  (SELECT chamber_id::text FROM private.effective_intervals(
      '00000000-0000-4000-8000-000000000b21', (SELECT monday FROM _d), NULL, NULL)
    WHERE start_min = 600),
  '00000000-0000-4000-8000-000000000b31', 'season 1 applies inside its range');
SELECT is(
  (SELECT count(*)::int FROM private.effective_intervals(
      '00000000-0000-4000-8000-000000000b21', (SELECT monday + 21 FROM _d), NULL, NULL)
    WHERE start_min = 600),
  0, 'no session applies in the gap between seasons');
SELECT is(
  (SELECT chamber_id::text FROM private.effective_intervals(
      '00000000-0000-4000-8000-000000000b21', (SELECT monday + 28 FROM _d), NULL, NULL)
    WHERE start_min = 600),
  '00000000-0000-4000-8000-000000000b32', 'season 2 applies inside its range');

SELECT is(
  (SELECT count(*)::int FROM public.get_public_doctor_effective_schedule(
      ARRAY['00000000-0000-4000-8000-000000000b21']::uuid[],
      (SELECT monday FROM _d), (SELECT monday FROM _d))
    WHERE start_min = 600),
  1, 'public resolver includes the session inside its validity range');

SELECT * FROM finish();
ROLLBACK;
