-- "Name not listed" requests: validation, one pending per user, privileges, admin decision.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(14);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000004a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-lr-1@example.com'),
  ('00000000-0000-0000-0000-0000000004a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-lr-2@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000004c1', 'pgtap-lr-cat', '{"en":"LR cat"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status)
VALUES ('00000000-0000-4000-8000-0000000004d1', 'pgtap-lr-one', '00000000-0000-4000-8000-0000000004c1', '{"en":"One"}'::jsonb, 'pending'::public.verification_status);

SELECT ok(NOT has_function_privilege('anon', 'public.request_doctor_listing(text,text,text,text,text,text,text,text)', 'EXECUTE'),
  'anon cannot request a listing');
SELECT ok(NOT has_function_privilege('authenticated', 'public.admin_decide_doctor_listing(uuid,text,uuid,uuid,text)', 'EXECUTE'),
  'signed-in users cannot decide requests');
SELECT ok(has_function_privilege('service_role', 'public.admin_decide_doctor_listing(uuid,text,uuid,uuid,text)', 'EXECUTE'),
  'service role can decide requests');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000004a1', true);

SELECT throws_ok($$SELECT public.request_doctor_listing('Dr A', 'WB-1', NULL, NULL, NULL, NULL, NULL, '')$$,
  'consent_required', 'consent is required');
SELECT throws_ok($$SELECT public.request_doctor_listing('', 'WB-1', NULL, NULL, NULL, NULL, NULL, 'v1')$$,
  'name_required', 'name is required');
SELECT throws_ok($$SELECT public.request_doctor_listing('Dr A', '  ', NULL, NULL, NULL, NULL, NULL, 'v1')$$,
  'registration_required', 'registration number is required');
SELECT lives_ok($$SELECT public.request_doctor_listing('Dr A', 'WB-1', 'WBMC', 'Cardiology', '9876543210', 'Cooch Behar', 'hi', 'v1')$$,
  'a valid request is accepted');
SELECT throws_ok($$SELECT public.request_doctor_listing('Dr A', 'WB-1', NULL, NULL, NULL, NULL, NULL, 'v1')$$,
  'listing_already_pending', 'only one pending request per user');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000004a2', true);
SELECT is((SELECT count(*)::int FROM public.doctor_listing_requests), 0, 'users cannot see other users requests');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000004a1', true);
SELECT is((SELECT count(*)::int FROM public.doctor_listing_requests), 1, 'the requester sees their own request');

RESET ROLE;
SELECT throws_ok($$SELECT public.admin_decide_doctor_listing((SELECT id FROM public.doctor_listing_requests LIMIT 1), 'approve', NULL, NULL, NULL)$$,
  'doctor_not_found', 'approval needs a doctor id');
SELECT is(public.admin_decide_doctor_listing((SELECT id FROM public.doctor_listing_requests LIMIT 1), 'approve', NULL,
  '00000000-0000-4000-8000-0000000004d1', 'ok'), 'approved', 'approval links the requester');
SELECT is((SELECT user_id FROM public.doctor_accounts WHERE doctor_id = '00000000-0000-4000-8000-0000000004d1'),
  '00000000-0000-0000-0000-0000000004a1'::uuid, 'the requester is now the owner');
SELECT throws_ok($$SELECT public.admin_decide_doctor_listing((SELECT id FROM public.doctor_listing_requests LIMIT 1), 'reject', NULL, NULL, NULL)$$,
  'request_not_pending', 'a decided request cannot be decided again');

SELECT * FROM finish();
ROLLBACK;
