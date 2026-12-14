-- Scheduling foundation: sessions, doctor-wide overlap rule, exceptions, legacy-schedule bridge.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(23);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000008a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-sf-a@example.com'),
  ('00000000-0000-0000-0000-0000000008a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-sf-b@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000008c1', 'pgtap-sf-cat', '{"en":"SF cat"}'::jsonb);
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000008c2', 'state'::public.location_type, 'pgtap-sf-state', '{"en":"SF state"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-0000000008d1', 'pgtap-sf-one', '00000000-0000-4000-8000-0000000008c1', '{"en":"One"}'::jsonb, 'verified'::public.verification_status),
  ('00000000-0000-4000-8000-0000000008d2', 'pgtap-sf-two', '00000000-0000-4000-8000-0000000008c1', '{"en":"Two"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source) VALUES
  ('00000000-0000-4000-8000-0000000008d1', '00000000-0000-0000-0000-0000000008a1', 'v1', 'invite'),
  ('00000000-0000-4000-8000-0000000008d2', '00000000-0000-0000-0000-0000000008a2', 'v1', 'invite');
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone) VALUES
  ('00000000-0000-4000-8000-0000000008e1', '00000000-0000-4000-8000-0000000008d1', 'Chamber A', '00000000-0000-4000-8000-0000000008c2', '1 Road', '9876543210'),
  ('00000000-0000-4000-8000-0000000008e2', '00000000-0000-4000-8000-0000000008d1', 'Chamber B', '00000000-0000-4000-8000-0000000008c2', '2 Road', '9876543211'),
  ('00000000-0000-4000-8000-0000000008e3', '00000000-0000-4000-8000-0000000008d2', 'Other doctor chamber', '00000000-0000-4000-8000-0000000008c2', '3 Road', '9876543212');

SELECT ok(NOT has_function_privilege('anon', 'public.doctor_save_session(uuid, uuid, int, text, text, date, date)', 'EXECUTE'), 'anon cannot save a session');
SELECT ok(NOT has_function_privilege('anon', 'public.doctor_set_schedule_exception(text, date, uuid, uuid, text, text, text)', 'EXECUTE'), 'anon cannot set an exception');
SELECT ok(NOT has_table_privilege('authenticated', 'public.chamber_sessions', 'INSERT'), 'authenticated cannot write sessions directly');

-- Next Monday that is at least a week away (IST).
CREATE TEMP TABLE _d AS
  SELECT ((now() AT TIME ZONE 'Asia/Kolkata')::date + ((8 - extract(isodow FROM (now() AT TIME ZONE 'Asia/Kolkata')::date)::int) % 7) + 7) AS monday;
GRANT SELECT ON _d TO authenticated;

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000008a1', true);

SELECT lives_ok(
  $create$SELECT public.doctor_save_session(NULL, '00000000-0000-4000-8000-0000000008e1', 1, '10:00', '13:00')$create$,
  'create a session');
SELECT throws_ok(
  $$SELECT public.doctor_save_session(NULL, '00000000-0000-4000-8000-0000000008e1', 1, '12:00', '14:00')$$,
  'P0001', 'session_overlap', 'same-chamber overlap is rejected');
SELECT throws_ok(
  $$SELECT public.doctor_save_session(NULL, '00000000-0000-4000-8000-0000000008e2', 1, '11:00', '12:00')$$,
  'P0001', 'session_overlap', 'overlap across the doctor''s other chamber is rejected');
SELECT lives_ok(
  $$SELECT public.doctor_save_session(NULL, '00000000-0000-4000-8000-0000000008e2', 1, '13:00', '15:00')$$,
  'a session that starts when another ends is allowed');
SELECT throws_ok(
  $$SELECT public.doctor_save_session(NULL, '00000000-0000-4000-8000-0000000008e3', 2, '10:00', '11:00')$$,
  'P0001', 'chamber_not_found', 'cannot use another doctor''s chamber');
SELECT throws_ok(
  $$SELECT public.doctor_save_session(NULL, '00000000-0000-4000-8000-0000000008e1', 1, '11:00', '10:00')$$,
  'P0001', 'invalid_time_range', 'end must be after start');

SELECT is(
  (SELECT schedule FROM public.chambers WHERE id = '00000000-0000-4000-8000-0000000008e1'),
  '[{"day": "mon", "open": "10:00", "close": "13:00"}]'::jsonb,
  'legacy schedule cache follows the sessions');

SELECT lives_ok(
  $cancel$SELECT public.doctor_set_schedule_exception('cancel', (SELECT monday FROM _d), (SELECT id FROM public.chamber_sessions WHERE doctor_id = '00000000-0000-4000-8000-0000000008d1' AND chamber_id = '00000000-0000-4000-8000-0000000008e1' AND weekday = 1 AND start_min = 600 AND end_min = 780 AND is_active), NULL, NULL, NULL, 'leave')$cancel$,
  'cancel one date');
SELECT lives_ok(
  $$SELECT public.doctor_set_schedule_exception('add', (SELECT monday FROM _d), NULL, '00000000-0000-4000-8000-0000000008e2', '10:00', '12:00', NULL)$$,
  'a cancelled slot is free for an added session');
SELECT throws_ok(
  $$SELECT public.doctor_set_schedule_exception('add', (SELECT monday FROM _d), NULL, '00000000-0000-4000-8000-0000000008e1', '11:00', '12:30', NULL)$$,
  'P0001', 'session_overlap', 'exception overlap on the effective day is rejected');

SELECT throws_ok(
  $$SELECT note FROM public.chamber_session_exceptions$$,
  '42501', NULL, 'the note column is not readable through the table');
SELECT is(
  (SELECT note FROM public.get_my_schedule_exceptions((SELECT monday FROM _d), (SELECT monday FROM _d)) WHERE kind = 'cancel'),
  'leave', 'the owner reads the note through the RPC');

SELECT ok(NOT has_function_privilege('anon', 'public.doctor_save_sessions_bulk(uuid, integer[], text, text, date, date)', 'EXECUTE'), 'anon cannot bulk-save sessions');
SELECT lives_ok(
  $bulk$SELECT public.doctor_save_sessions_bulk('00000000-0000-4000-8000-0000000008e1', ARRAY[3,4,5], '09:00', '10:00')$bulk$,
  'bulk create the same session on several weekdays');
SELECT is(
  (SELECT count(*)::int FROM public.chamber_sessions
    WHERE doctor_id = '00000000-0000-4000-8000-0000000008d1'
      AND weekday IN (3,4,5) AND start_min = 540 AND end_min = 600 AND is_active),
  3, 'bulk create inserts every selected weekday');
SELECT throws_ok(
  $bulk$SELECT public.doctor_save_sessions_bulk('00000000-0000-4000-8000-0000000008e1', ARRAY[1,2], '11:00', '12:00')$bulk$,
  'P0001', 'session_overlap', 'bulk create rejects the whole operation when one selected weekday overlaps');
SELECT is(
  (SELECT count(*)::int FROM public.chamber_sessions
    WHERE doctor_id = '00000000-0000-4000-8000-0000000008d1'
      AND weekday = 2 AND start_min = 660 AND end_min = 720 AND is_active),
  0, 'bulk create does not partially insert a non-conflicting weekday');
SELECT throws_ok(
  $bulk$SELECT public.doctor_save_sessions_bulk('00000000-0000-4000-8000-0000000008e1', ARRAY[2,2], '09:00', '10:00')$bulk$,
  'P0001', 'invalid_weekdays', 'bulk create rejects duplicate weekdays');

RESET ROLE;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000008a1', true);
UPDATE public.chambers SET schedule = '[{"day":"mon","open":"10:00","close":"13:00"},{"day":"tue","open":"09:00","close":"10:00"}]'::jsonb
 WHERE id = '00000000-0000-4000-8000-0000000008e1';
SELECT is(
  (SELECT count(*)::int FROM public.chamber_sessions WHERE chamber_id = '00000000-0000-4000-8000-0000000008e1' AND weekday = 1 AND start_min = 600 AND end_min = 780 AND is_active)
  + (SELECT count(*)::int FROM public.chamber_session_exceptions WHERE session_id = (SELECT id FROM public.chamber_sessions WHERE chamber_id = '00000000-0000-4000-8000-0000000008e1' AND weekday = 1 AND start_min = 600 AND end_min = 780 AND is_active)),
  2, 'a legacy schedule write keeps the matching session and its exceptions');

UPDATE public.chambers SET deleted_at = now() WHERE id = '00000000-0000-4000-8000-0000000008e2';
SELECT is(
  (SELECT count(*)::int FROM public.chamber_sessions WHERE chamber_id = '00000000-0000-4000-8000-0000000008e2' AND is_active), 0,
  'archiving a chamber deactivates, not deletes, its sessions');

SELECT * FROM finish();
ROLLBACK;
