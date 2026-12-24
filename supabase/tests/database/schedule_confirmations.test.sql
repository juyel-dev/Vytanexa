-- Schedule confirmation: only the owning doctor writes it; the public reads verified doctors only.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(6);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000008a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-sc-a@example.com');
INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000008c1', 'pgtap-sc-cat', '{"en":"SC cat"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-0000000008d1', 'pgtap-sc-one', '00000000-0000-4000-8000-0000000008c1', '{"en":"One"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source)
VALUES ('00000000-0000-4000-8000-0000000008d1', '00000000-0000-0000-0000-0000000008a1', 'v1', 'invite');

SELECT ok(NOT has_function_privilege('anon', 'public.doctor_confirm_schedule()', 'EXECUTE'), 'anon cannot confirm');
SELECT ok(NOT has_table_privilege('authenticated', 'public.doctor_schedule_confirmations', 'INSERT'), 'no direct writes');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '', true);
SELECT throws_ok($$SELECT public.doctor_confirm_schedule()$$, '28000', 'not_authenticated', 'needs a signed-in user');
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000008a1', true);
SELECT isnt(public.doctor_confirm_schedule(), NULL::timestamptz, 'the doctor confirms');
SELECT isnt(public.doctor_confirm_schedule(), NULL::timestamptz, 'confirming again updates the row');

RESET ROLE;
SET LOCAL ROLE anon;
SELECT is((SELECT count(*)::int FROM public.doctor_schedule_confirmations WHERE doctor_id = '00000000-0000-4000-8000-0000000008d1'), 1, 'patients can read it');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
