-- Admin review of flagged doctor edits: approve, revert, restore badge, single use.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(13);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-rv-1@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000005c1', 'pgtap-rv-cat', '{"en":"RV cat"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, registration_no, verification_status)
VALUES ('00000000-0000-4000-8000-0000000005d1', 'pgtap-rv-one', '00000000-0000-4000-8000-0000000005c1', '{"en":"One"}'::jsonb, 'WB-111', 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source)
VALUES ('00000000-0000-4000-8000-0000000005d1', '00000000-0000-0000-0000-0000000005a1', 'v1', 'invite');

SELECT ok(NOT has_function_privilege('authenticated', 'public.admin_review_doctor_revision(bigint, text, uuid, boolean)', 'EXECUTE'),
  'signed-in users cannot review revisions');
SELECT ok(has_function_privilege('service_role', 'public.admin_review_doctor_revision(bigint, text, uuid, boolean)', 'EXECUTE'),
  'the service role can review revisions');

-- The owner makes two flagged edits
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000005a1', true);
SELECT public.doctor_update_profile('{"name_translations": {"en": "Changed"}}');
SELECT public.doctor_update_profile('{"registration_no": "WB-999"}');
RESET ROLE;

SELECT is((SELECT count(*)::int FROM public.doctor_profile_revisions
            WHERE doctor_id = '00000000-0000-4000-8000-0000000005d1' AND needs_review AND reviewed_at IS NULL), 2,
  'both edits wait for review');
SELECT is((SELECT registration_unverified FROM public.doctors WHERE id = '00000000-0000-4000-8000-0000000005d1'), true,
  'the registration change removed the badge');

SET LOCAL ROLE service_role;
SELECT is(public.admin_review_doctor_revision(
  (SELECT id FROM public.doctor_profile_revisions WHERE doctor_id = '00000000-0000-4000-8000-0000000005d1' AND changes -> 'after' -> 'name_translations' IS NOT NULL),
  'revert', NULL), 'revert', 'the name change can be reverted');
RESET ROLE;
SELECT is((SELECT name_translations ->> 'en' FROM public.doctors WHERE id = '00000000-0000-4000-8000-0000000005d1'), 'One',
  'the previous name is back');
SELECT isnt((SELECT reviewed_at FROM public.doctor_profile_revisions WHERE doctor_id = '00000000-0000-4000-8000-0000000005d1' AND changes -> 'after' -> 'name_translations' IS NOT NULL),
  NULL::timestamptz, 'the revision is marked reviewed');

SET LOCAL ROLE service_role;
SELECT is(public.admin_review_doctor_revision(
  (SELECT id FROM public.doctor_profile_revisions WHERE doctor_id = '00000000-0000-4000-8000-0000000005d1' AND changes -> 'after' -> 'registration_no' IS NOT NULL),
  'approve', NULL, true), 'approve', 'the registration change can be approved with the badge restored');
RESET ROLE;
SELECT is((SELECT registration_unverified FROM public.doctors WHERE id = '00000000-0000-4000-8000-0000000005d1'), false, 'the badge is back');
SELECT is((SELECT registration_no FROM public.doctors WHERE id = '00000000-0000-4000-8000-0000000005d1'), 'WB-999', 'approving keeps the new registration number');

SET LOCAL ROLE service_role;
SELECT throws_ok(
  $$SELECT public.admin_review_doctor_revision((SELECT id FROM public.doctor_profile_revisions WHERE doctor_id = '00000000-0000-4000-8000-0000000005d1' AND changes -> 'after' -> 'registration_no' IS NOT NULL), 'approve', NULL)$$,
  'P0001', 'revision_not_pending', 'a revision is reviewed only once');
SELECT throws_ok($$SELECT public.admin_review_doctor_revision(1, 'maybe', NULL)$$, 'P0001', 'invalid_decision', 'the decision is validated');
SELECT throws_ok($$SELECT public.admin_review_doctor_revision(999999999, 'approve', NULL)$$, 'P0001', 'revision_not_found', 'an unknown revision is reported');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
