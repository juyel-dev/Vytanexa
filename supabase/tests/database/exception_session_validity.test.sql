-- One-day cancel/change must target a session in force on that date (seasonal window).
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(7);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-000000000d01', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-ev-a@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000d11', 'pgtap-ev-cat', '{"en":"EV cat"}'::jsonb);
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000d12', 'state'::public.location_type, 'pgtap-ev-state', '{"en":"EV state"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-000000000d21', 'pgtap-ev-one', '00000000-0000-4000-8000-000000000d11', '{"en":"Exception Validity"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source) VALUES
  ('00000000-0000-4000-8000-000000000d21', '00000000-0000-0000-0000-000000000d01', 'v1', 'invite');
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone) VALUES
  ('00000000-0000-4000-8000-000000000d31', '00000000-0000-4000-8000-000000000d21', 'Season A', '00000000-0000-4000-8000-000000000d12', '1 Road', '9876543210');

-- A seasonal session in force only from today+30 to today+60, on the weekday of today+40.
INSERT INTO public.chamber_sessions (id, doctor_id, chamber_id, weekday, start_min, end_min, effective_from, effective_to)
VALUES ('00000000-0000-4000-8000-000000000d41', '00000000-0000-4000-8000-000000000d21', '00000000-0000-4000-8000-000000000d31',
        extract(isodow FROM ((now() AT TIME ZONE 'Asia/Kolkata')::date + 40))::int, 60, 120,
        (now() AT TIME ZONE 'Asia/Kolkata')::date + 30, (now() AT TIME ZONE 'Asia/Kolkata')::date + 60);

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000d01', true);

SELECT throws_ok(
  $$SELECT public.doctor_set_schedule_exception('cancel', ((now() AT TIME ZONE 'Asia/Kolkata')::date + 26), '00000000-0000-4000-8000-000000000d41', NULL, NULL, NULL, NULL)$$,
  'session_not_on_date', 'cannot cancel a date before the session window starts');
SELECT throws_ok(
  $$SELECT public.doctor_set_schedule_exception('change', ((now() AT TIME ZONE 'Asia/Kolkata')::date + 26), '00000000-0000-4000-8000-000000000d41', '00000000-0000-4000-8000-000000000d31', '01:00', '02:00', NULL)$$,
  'session_not_on_date', 'cannot change a date before the session window starts');
SELECT throws_ok(
  $$SELECT public.doctor_set_schedule_exception('cancel', ((now() AT TIME ZONE 'Asia/Kolkata')::date + 68), '00000000-0000-4000-8000-000000000d41', NULL, NULL, NULL, NULL)$$,
  'session_not_on_date', 'cannot cancel a date after the session window ends');
SELECT lives_ok(
  $$SELECT public.doctor_set_schedule_exception('cancel', ((now() AT TIME ZONE 'Asia/Kolkata')::date + 40), '00000000-0000-4000-8000-000000000d41', NULL, NULL, NULL, NULL)$$,
  'can cancel a date inside the window');
SELECT lives_ok(
  $$SELECT public.doctor_set_schedule_exception('change', ((now() AT TIME ZONE 'Asia/Kolkata')::date + 47), '00000000-0000-4000-8000-000000000d41', '00000000-0000-4000-8000-000000000d31', '01:00', '02:30', 'x')$$,
  'can change a date inside the window');
SELECT lives_ok(
  $$SELECT public.doctor_set_schedule_exception('add', ((now() AT TIME ZONE 'Asia/Kolkata')::date + 3), NULL, '00000000-0000-4000-8000-000000000d31', '05:00', '06:00', NULL)$$,
  'an extra one-off session is unaffected by the window rule');

RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.chamber_session_exceptions WHERE doctor_id = '00000000-0000-4000-8000-000000000d21'), 3,
  'only the three valid exceptions were stored');

SELECT * FROM finish();
ROLLBACK;
