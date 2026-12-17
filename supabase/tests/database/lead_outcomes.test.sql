-- Request outcomes and the weekly summary: ownership, validation, privacy, and the
-- numbers matching hand-counted rows.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(16);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-000000000d01', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-lo-a@example.com'),
  ('00000000-0000-0000-0000-000000000d02', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-lo-b@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-000000000d11', 'pgtap-lo-cat', '{"en":"LO cat"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-000000000d21', 'pgtap-lo-one', '00000000-0000-4000-8000-000000000d11', '{"en":"LO One"}'::jsonb, 'verified'::public.verification_status),
  ('00000000-0000-4000-8000-000000000d22', 'pgtap-lo-two', '00000000-0000-4000-8000-000000000d11', '{"en":"LO Two"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source) VALUES
  ('00000000-0000-4000-8000-000000000d21', '00000000-0000-0000-0000-000000000d01', 'v1', 'invite'),
  ('00000000-0000-4000-8000-000000000d22', '00000000-0000-0000-0000-000000000d02', 'v1', 'invite');

-- doctor one: a new request (2 days old), a contacted one (3 days old, answered after 30 min),
-- an old contacted one (20 days), and a spam one. doctor two: one contacted request.
INSERT INTO public.leads (id, doctor_id, patient_name, patient_phone, status, created_at, contacted_at) VALUES
  ('00000000-0000-4000-8000-000000000d31', '00000000-0000-4000-8000-000000000d21', 'New', '9876543210', 'new', now() - interval '2 days', NULL),
  ('00000000-0000-4000-8000-000000000d32', '00000000-0000-4000-8000-000000000d21', 'Contacted', '9876543210', 'contacted', now() - interval '3 days', now() - interval '3 days' + interval '30 minutes'),
  ('00000000-0000-4000-8000-000000000d33', '00000000-0000-4000-8000-000000000d21', 'Old', '9876543210', 'contacted', now() - interval '20 days', now() - interval '20 days' + interval '1 hour'),
  ('00000000-0000-4000-8000-000000000d34', '00000000-0000-4000-8000-000000000d21', 'Spam', '9876543210', 'spam', now(), NULL),
  ('00000000-0000-4000-8000-000000000d35', '00000000-0000-4000-8000-000000000d22', 'Other doctor', '9876543210', 'contacted', now() - interval '1 day', now());

SELECT ok(NOT has_function_privilege('anon', 'public.doctor_set_lead_outcome(uuid, text)', 'EXECUTE'), 'anon cannot set an outcome');
SELECT ok(NOT has_function_privilege('anon', 'public.get_my_weekly_summary()', 'EXECUTE'), 'anon cannot read a summary');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000d01', true);

SELECT throws_ok($$SELECT public.doctor_set_lead_outcome('00000000-0000-4000-8000-000000000d31', 'came')$$, 'not_contacted', 'a request not yet contacted cannot get an outcome');
SELECT is(public.doctor_set_lead_outcome('00000000-0000-4000-8000-000000000d32', 'came'), 'came', 'doctor records that the patient came');
SELECT is(public.doctor_set_lead_outcome('00000000-0000-4000-8000-000000000d32', 'no_show'), 'no_show', 'doctor can change the outcome');
SELECT throws_ok($$SELECT public.doctor_set_lead_outcome('00000000-0000-4000-8000-000000000d32', 'sleepy')$$, 'invalid_outcome', 'unknown outcomes are refused');
SELECT throws_ok($$SELECT public.doctor_set_lead_outcome('00000000-0000-4000-8000-000000000d35', 'came')$$, 'lead_not_found', 'another doctor''s request cannot be written');
SELECT throws_ok($$SELECT public.doctor_set_lead_outcome('00000000-0000-4000-8000-000000000d34', 'came')$$, 'lead_not_found', 'a spam request cannot be written');
SELECT is(public.doctor_set_lead_outcome('00000000-0000-4000-8000-000000000d33', 'came'), 'came', 'an older request can still get an outcome');

SELECT results_eq(
  $$SELECT new_requests, answered, median_reply_minutes, outcomes_recorded, came, total_requests FROM public.get_my_weekly_summary()$$,
  $$VALUES (2, 1, 30, 2, 1, 3)$$,
  'the weekly summary matches the hand-counted rows');

SELECT is(public.doctor_set_lead_outcome('00000000-0000-4000-8000-000000000d32', NULL), NULL, 'clearing removes the outcome');
SELECT is((SELECT count(*)::int FROM public.lead_outcomes), 1, 'the doctor sees only their own remaining outcome');
SELECT throws_ok($$INSERT INTO public.lead_outcomes (lead_id, doctor_id, outcome) VALUES ('00000000-0000-4000-8000-000000000d33', '00000000-0000-4000-8000-000000000d21', 'came')$$, '42501', NULL, 'outcomes cannot be written directly');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000d02', true);
SELECT is((SELECT count(*)::int FROM public.lead_outcomes), 0, 'another doctor cannot read these outcomes');
SELECT throws_ok($$SELECT public.doctor_set_lead_outcome('00000000-0000-4000-8000-000000000d33', NULL)$$, 'lead_not_found', 'another doctor cannot clear them');

RESET ROLE;
SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT count(*) FROM public.lead_outcomes$$, '42501', NULL, 'patients and visitors cannot read outcomes');

SELECT * FROM finish();
ROLLBACK;
