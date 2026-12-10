-- Doctor Requests Inbox: owner-only read access and guarded status transitions.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(25);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dli-doctor-a@example.com'),
  ('00000000-0000-0000-0000-0000000005a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dli-doctor-b@example.com'),
  ('00000000-0000-0000-0000-0000000005a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dli-patient@example.com'),
  ('00000000-0000-0000-0000-0000000005a4', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dli-unrelated@example.com');

INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000005c1', 'pgtap-dli-category', '{"en":"DLI category"}'::jsonb);

INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status)
VALUES
  ('00000000-0000-4000-8000-0000000005d1', 'pgtap-dli-doctor-a', '00000000-0000-4000-8000-0000000005c1', '{"en":"Doctor A"}'::jsonb, 'verified'::public.verification_status),
  ('00000000-0000-4000-8000-0000000005d2', 'pgtap-dli-doctor-b', '00000000-0000-4000-8000-0000000005c1', '{"en":"Doctor B"}'::jsonb, 'verified'::public.verification_status);

INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source)
VALUES
  ('00000000-0000-4000-8000-0000000005d1', '00000000-0000-0000-0000-0000000005a1', 'v1', 'invite'),
  ('00000000-0000-4000-8000-0000000005d2', '00000000-0000-0000-0000-0000000005a2', 'v1', 'invite');

INSERT INTO public.leads (id, doctor_id, patient_name, patient_phone, status, user_id)
VALUES
  ('00000000-0000-4000-8000-0000000005e1', '00000000-0000-4000-8000-0000000005d1', 'Patient One', '9876543210', 'new'::public.lead_status, NULL),
  ('00000000-0000-4000-8000-0000000005e2', '00000000-0000-4000-8000-0000000005d1', 'Patient Two', '9876543211', 'new'::public.lead_status, '00000000-0000-0000-0000-0000000005a3'),
  ('00000000-0000-4000-8000-0000000005e3', '00000000-0000-4000-8000-0000000005d1', 'Hidden Spam', '9876543212', 'spam'::public.lead_status, NULL),
  ('00000000-0000-4000-8000-0000000005e4', '00000000-0000-4000-8000-0000000005d2', 'Other Doctor Patient', '9876543213', 'new'::public.lead_status, NULL);

SELECT ok(NOT has_table_privilege('anon', 'public.leads', 'SELECT'),
  'anonymous users cannot read patient requests');
SELECT ok(has_table_privilege('authenticated', 'public.leads', 'SELECT'),
  'authenticated users retain SELECT subject to RLS');
SELECT ok(NOT has_table_privilege('authenticated', 'public.leads', 'UPDATE'),
  'doctors cannot directly update lead rows');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'leads'
    AND policyname = 'leads_doctor_owner_read'
    AND cmd = 'SELECT' AND roles @> ARRAY['authenticated'::name]
), 'doctor owner read policy is installed');
SELECT ok(NOT has_function_privilege('anon', 'public.doctor_update_lead_status(uuid,public.lead_status)', 'EXECUTE'),
  'anonymous callers cannot update a request');
SELECT ok(has_function_privilege('authenticated', 'public.doctor_update_lead_status(uuid,public.lead_status)', 'EXECUTE'),
  'authenticated doctors can use the guarded status RPC');
SELECT ok(NOT has_function_privilege('anon', 'private.doctor_update_lead_status_impl(uuid,public.lead_status)', 'EXECUTE'),
  'anonymous callers cannot execute the private status implementation');
SELECT ok(has_function_privilege('authenticated', 'private.doctor_update_lead_status_impl(uuid,public.lead_status)', 'EXECUTE'),
  'the invoker wrapper can execute the granted private implementation');
SELECT ok(NOT (
  SELECT prosecdef FROM pg_proc
  WHERE oid = 'public.doctor_update_lead_status(uuid,public.lead_status)'::regprocedure
), 'public status wrapper is SECURITY INVOKER');
SELECT ok((
  SELECT prosecdef FROM pg_proc
  WHERE oid = 'private.doctor_update_lead_status_impl(uuid,public.lead_status)'::regprocedure
), 'private status implementation is SECURITY DEFINER');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000005a1', true);
SELECT is((SELECT count(*)::int FROM public.leads), 2,
  'Doctor A sees only their own non-spam requests');
SELECT is((SELECT patient_phone FROM public.leads WHERE id = '00000000-0000-4000-8000-0000000005e1'),
  '9876543210', 'Doctor A can read the phone on their own request');
SELECT is((SELECT count(*)::int FROM public.leads WHERE id = '00000000-0000-4000-8000-0000000005e4'),
  0, 'Doctor A cannot read Doctor B requests');
SELECT is((SELECT count(*)::int FROM public.leads WHERE id = '00000000-0000-4000-8000-0000000005e3'),
  0, 'Admin-marked spam requests are hidden from doctors');
SELECT is(public.doctor_update_lead_status('00000000-0000-4000-8000-0000000005e1', 'contacted'::public.lead_status),
  true, 'Doctor A can mark their new request contacted');
SELECT ok((SELECT contacted_at IS NOT NULL FROM public.leads WHERE id = '00000000-0000-4000-8000-0000000005e1'),
  'contacted_at is set when Doctor A marks the request contacted');
SELECT is(public.doctor_update_lead_status('00000000-0000-4000-8000-0000000005e1', 'contacted'::public.lead_status),
  true, 'repeating the current status is safely idempotent');
SELECT is(public.doctor_update_lead_status('00000000-0000-4000-8000-0000000005e1', 'completed'::public.lead_status),
  true, 'Doctor A can mark a contacted request handled');
SELECT is(public.doctor_update_lead_status('00000000-0000-4000-8000-0000000005e1', 'contacted'::public.lead_status),
  false, 'handled requests cannot be moved backwards');
SELECT throws_ok(
  $$SELECT public.doctor_update_lead_status('00000000-0000-4000-8000-0000000005e1', 'spam'::public.lead_status)$$,
  'P0001', 'invalid_status', 'doctors cannot use the RPC to mark requests as spam');
SELECT is(public.doctor_update_lead_status('00000000-0000-4000-8000-0000000005e4', 'contacted'::public.lead_status),
  false, 'Doctor A cannot update a request owned by Doctor B');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000005a4', true);
SELECT is((SELECT count(*)::int FROM public.leads WHERE doctor_id = '00000000-0000-4000-8000-0000000005d1'),
  0, 'a signed-in user without doctor ownership sees no doctor requests');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000005a2', true);
SELECT is((SELECT count(*)::int FROM public.leads), 1,
  'Doctor B sees only their own request');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000005a3', true);
SELECT is((SELECT count(*)::int FROM public.leads), 1,
  'patient-side own request history remains available');
SELECT is((SELECT patient_name FROM public.leads LIMIT 1), 'Patient Two',
  'the patient still sees their own request only');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
