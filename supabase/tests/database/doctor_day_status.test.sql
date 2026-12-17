-- One-tap day status ("running late" / "not sitting today"): validation,
-- idempotent off, today's weekly sessions cancelled and restored by undo,
-- and who can read or call what.
-- Run only against the disposable local stack via: npm run db:test
-- Note: needs a session today ending 23:59 IST, so it is not meaningful in the last minute of the day.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(15);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-000000000c01', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-ds-a@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000c11', 'pgtap-ds-cat', '{"en":"DS cat"}'::jsonb);
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000c12', 'state'::public.location_type, 'pgtap-ds-state', '{"en":"DS state"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-000000000c21', 'pgtap-ds-one', '00000000-0000-4000-8000-000000000c11', '{"en":"Day Status"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source) VALUES
  ('00000000-0000-4000-8000-000000000c21', '00000000-0000-0000-0000-000000000c01', 'v1', 'invite');
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone) VALUES
  ('00000000-0000-4000-8000-000000000c31', '00000000-0000-4000-8000-000000000c21', 'Status A', '00000000-0000-4000-8000-000000000c12', '1 Road', '9876543210');

SELECT ok(NOT has_function_privilege('anon', 'public.doctor_set_day_status(text, int)', 'EXECUTE'), 'anon cannot set a day status');
SELECT ok(NOT has_function_privilege('anon', 'public.doctor_clear_day_status()', 'EXECUTE'), 'anon cannot clear a day status');

-- A weekly session today that ends at 23:59 IST, so it is still "remaining".
INSERT INTO public.chamber_sessions (doctor_id, chamber_id, weekday, start_min, end_min)
VALUES ('00000000-0000-4000-8000-000000000c21', '00000000-0000-4000-8000-000000000c31',
        extract(isodow FROM (now() AT TIME ZONE 'Asia/Kolkata')::date)::int, 23 * 60, 23 * 60 + 59);

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000c01', true);

SELECT lives_ok($$SELECT public.doctor_set_day_status('late', 30)$$, 'doctor can mark 30 minutes late');
SELECT is((SELECT late_minutes FROM public.doctor_day_status WHERE doctor_id = '00000000-0000-4000-8000-000000000c21'), 30::smallint, 'the late minutes are stored');
SELECT throws_ok($$SELECT public.doctor_set_day_status('late', 45)$$, 'invalid_minutes', '45 minutes is not an allowed delay');
SELECT throws_ok($$SELECT public.doctor_set_day_status('sleepy', NULL)$$, 'invalid_kind', 'unknown kinds are refused');

SELECT lives_ok($$SELECT public.doctor_set_day_status('off', NULL)$$, 'doctor can mark today as not sitting');
-- the note column is private to the doctor's RPC, so read it as the table owner
RESET ROLE;
SELECT is(
  (SELECT count(*)::int FROM public.chamber_session_exceptions WHERE doctor_id = '00000000-0000-4000-8000-000000000c21' AND kind = 'cancel' AND note = 'day_off'),
  1, 'off cancels today''s remaining weekly session');
SET LOCAL ROLE authenticated;
SELECT throws_ok($$SELECT public.doctor_set_day_status('late', 30)$$, 'already_off', 'cannot mark late while off');
SELECT lives_ok($$SELECT public.doctor_set_day_status('off', NULL)$$, 'marking off twice is harmless');
-- the note column is private to the doctor's RPC, so read it as the table owner
RESET ROLE;
SELECT is(
  (SELECT count(*)::int FROM public.chamber_session_exceptions WHERE doctor_id = '00000000-0000-4000-8000-000000000c21' AND note = 'day_off'),
  1, 'marking off twice does not cancel again');
SET LOCAL ROLE authenticated;

SELECT lives_ok($$SELECT public.doctor_clear_day_status()$$, 'undo works');
-- the note column is private to the doctor's RPC, so read it as the table owner
RESET ROLE;
SELECT is(
  (SELECT count(*)::int FROM public.chamber_session_exceptions WHERE doctor_id = '00000000-0000-4000-8000-000000000c21' AND note = 'day_off'),
  0, 'undo restores the cancelled session');
SET LOCAL ROLE authenticated;
SELECT throws_ok($$SELECT public.doctor_clear_day_status()$$, 'no_status', 'undo with nothing set is refused');

SELECT public.doctor_set_day_status('late', 15);
RESET ROLE;
SET LOCAL ROLE anon;
SELECT is((SELECT count(*)::int FROM public.doctor_day_status WHERE doctor_id = '00000000-0000-4000-8000-000000000c21'), 1, 'patients can read the late status');

SELECT * FROM finish();
ROLLBACK;
