-- A doctor cannot review their own profile; other users still can.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(3);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000007a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-sr-1@example.com'),
  ('00000000-0000-0000-0000-0000000007a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-sr-2@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000007c1', 'pgtap-sr-cat', '{"en":"SR cat"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status)
VALUES ('00000000-0000-4000-8000-0000000007d1', 'pgtap-sr-one', '00000000-0000-4000-8000-0000000007c1', '{"en":"One"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source)
VALUES ('00000000-0000-4000-8000-0000000007d1', '00000000-0000-0000-0000-0000000007a1', 'v1', 'invite');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000007a1', true);
SELECT is(public.submit_review('doctor'::public.entity_type, '00000000-0000-4000-8000-0000000007d1', 'Dr One', 5, 'An excellent doctor, I recommend them to everyone.')->>'error',
  'own_profile', 'the owner cannot review their own profile');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000007a2', true);
SELECT is((public.submit_review('doctor'::public.entity_type, '00000000-0000-4000-8000-0000000007d1', 'Patient', 5, 'An excellent doctor, I recommend them to everyone.')->>'success')::boolean,
  true, 'another user can still review the doctor');

RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.reviews WHERE entity_id = '00000000-0000-4000-8000-0000000007d1'), 1,
  'only the other user''s review was stored');
SELECT * FROM finish();
ROLLBACK;
