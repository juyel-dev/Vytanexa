-- Doctor accounts and claim system: one owner per profile, claims decided by an admin
-- (service role), single-use invites, hide-my-profile, RLS on the new tables.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(26);

-- Fixtures (as the table owner) ------------------------------------------------
INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000002a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dc-1@example.com'),
  ('00000000-0000-0000-0000-0000000002a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dc-2@example.com'),
  ('00000000-0000-0000-0000-0000000002a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dc-3@example.com'),
  ('00000000-0000-0000-0000-0000000002a4', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dc-4@example.com');

INSERT INTO public.categories (id, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000002c1', 'pgtap-dc-cat', '{"en":"DC cat"}'::jsonb);
INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000002c2', 'state'::public.location_type, 'pgtap-dc-state', '{"en":"DC state"}'::jsonb);
INSERT INTO public.doctors (id, slug, category_id, name_translations, verification_status) VALUES
  ('00000000-0000-4000-8000-0000000002d1', 'pgtap-dc-one', '00000000-0000-4000-8000-0000000002c1', '{"en":"One"}'::jsonb, 'verified'::public.verification_status),
  ('00000000-0000-4000-8000-0000000002d2', 'pgtap-dc-two', '00000000-0000-4000-8000-0000000002c1', '{"en":"Two"}'::jsonb, 'verified'::public.verification_status);
INSERT INTO public.chambers (id, doctor_id, chamber_name, location_id, address_line, phone)
VALUES ('00000000-0000-4000-8000-0000000002e1', '00000000-0000-4000-8000-0000000002d1', 'Chamber one', '00000000-0000-4000-8000-0000000002c2', '1 Road', '9876543210');

INSERT INTO public.doctor_claim_invites (doctor_id, token_hash, expires_at) VALUES
  ('00000000-0000-4000-8000-0000000002d2', encode(sha256(convert_to('pgtap-invite-token-valid-0001', 'UTF8')), 'hex'), now() + interval '1 day'),
  ('00000000-0000-4000-8000-0000000002d2', encode(sha256(convert_to('pgtap-invite-token-expired-02', 'UTF8')), 'hex'), now() - interval '1 day');

-- Privileges -------------------------------------------------------------------
SELECT ok(NOT has_function_privilege('anon', 'public.request_doctor_claim(uuid, text, text, text)', 'EXECUTE'),
  'anon cannot request a claim');
SELECT ok(NOT has_function_privilege('authenticated', 'public.admin_decide_doctor_claim(uuid, text, uuid, text, boolean)', 'EXECUTE'),
  'authenticated users cannot decide claims');
SELECT ok(has_function_privilege('service_role', 'public.admin_decide_doctor_claim(uuid, text, uuid, text, boolean)', 'EXECUTE'),
  'the service role can decide claims');

-- Signed in as nobody ------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '', true);
SELECT throws_ok(
  $$SELECT public.request_doctor_claim('00000000-0000-4000-8000-0000000002d1', 'WB-1', 'hi', 'v1')$$,
  '28000', 'not_authenticated', 'a claim needs a signed-in user');

-- User 1 claims doctor 1 --------------------------------------------------------
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002a1', true);
SELECT isnt(public.request_doctor_claim('00000000-0000-4000-8000-0000000002d1', 'WB-1', 'I am the doctor', 'v1'),
  NULL::uuid, 'user 1 can request a claim');
SELECT throws_ok(
  $$SELECT public.request_doctor_claim('00000000-0000-4000-8000-0000000002d2', 'WB-2', 'again', 'v1')$$,
  'P0001', 'claim_already_pending', 'a user can have only one open claim');
SELECT is((SELECT count(*)::int FROM public.doctor_claims), 1, 'user 1 sees their own claim');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002a2', true);
SELECT is((SELECT count(*)::int FROM public.doctor_claims), 0, 'user 2 cannot see user 1''s claim');

-- Admin approves user 1 --------------------------------------------------------
RESET ROLE;
SET LOCAL ROLE service_role;
SELECT is(
  public.admin_decide_doctor_claim(
    (SELECT id FROM public.doctor_claims WHERE user_id = '00000000-0000-0000-0000-0000000002a1' AND status = 'pending'),
    'approve', NULL, 'registration matches'),
  'approved', 'admin approves the claim');
SELECT is((SELECT user_id FROM public.doctor_accounts WHERE doctor_id = '00000000-0000-4000-8000-0000000002d1'),
  '00000000-0000-0000-0000-0000000002a1'::uuid, 'user 1 now owns doctor 1');

-- A second claim on an owned profile is a dispute ---------------------------------
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002a2', true);
SELECT lives_ok(
  $$SELECT public.request_doctor_claim('00000000-0000-4000-8000-0000000002d1', 'WB-1', 'the other claimant', 'v1')$$,
  'a second user can still claim an owned profile');

RESET ROLE;
SET LOCAL ROLE service_role;
SELECT throws_ok(
  $$SELECT public.admin_decide_doctor_claim(
      (SELECT id FROM public.doctor_claims WHERE user_id = '00000000-0000-0000-0000-0000000002a2' AND status = 'pending'),
      'approve', NULL, NULL)$$,
  'P0001', 'doctor_already_claimed', 'approving over an existing owner needs an explicit transfer');
SELECT is(
  public.admin_decide_doctor_claim(
    (SELECT id FROM public.doctor_claims WHERE user_id = '00000000-0000-0000-0000-0000000002a2' AND status = 'pending'),
    'approve', NULL, 'verified in person', true),
  'approved', 'an explicit transfer succeeds');
SELECT is((SELECT user_id FROM public.doctor_accounts WHERE doctor_id = '00000000-0000-4000-8000-0000000002d1'),
  '00000000-0000-0000-0000-0000000002a2'::uuid, 'ownership moved to user 2');
SELECT is((SELECT count(*)::int FROM public.doctor_accounts WHERE user_id = '00000000-0000-0000-0000-0000000002a1'), 0,
  'user 1 no longer owns a profile');

-- Hide my profile ------------------------------------------------------------------
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002a2', true);
SELECT is(public.doctor_set_hidden(true), true, 'the owner can hide their profile');

RESET ROLE;
SET LOCAL ROLE anon;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '', true);
SELECT is((SELECT count(*)::int FROM public.doctors WHERE id = '00000000-0000-4000-8000-0000000002d1'), 0,
  'a hidden doctor is not publicly readable');
SELECT is((SELECT count(*)::int FROM public.chambers WHERE doctor_id = '00000000-0000-4000-8000-0000000002d1'), 0,
  'a hidden doctor''s chambers are not publicly readable');

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002a2', true);
SELECT is(public.doctor_set_hidden(false), false, 'the owner can show their profile again');

RESET ROLE;
SET LOCAL ROLE anon;
SELECT is((SELECT count(*)::int FROM public.doctors WHERE id = '00000000-0000-4000-8000-0000000002d1'), 1,
  'an unhidden doctor is publicly readable again');

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002a3', true);
SELECT throws_ok($$SELECT public.doctor_set_hidden(true)$$, 'P0001', 'no_doctor_profile',
  'a user without a profile cannot hide anything');

-- Invites ------------------------------------------------------------------------
SELECT is(public.redeem_doctor_invite('pgtap-invite-token-valid-0001', 'v1'),
  '00000000-0000-4000-8000-0000000002d2'::uuid, 'a valid invite links the user to the doctor');
SELECT throws_ok($$SELECT public.redeem_doctor_invite('pgtap-invite-token-valid-0001', 'v1')$$,
  'P0001', 'invite_invalid', 'an invite works only once');

SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002a4', true);
SELECT throws_ok($$SELECT public.redeem_doctor_invite('pgtap-invite-token-expired-02', 'v1')$$,
  'P0001', 'invite_invalid', 'an expired invite is rejected');

-- Table access --------------------------------------------------------------------
SELECT throws_ok($$SELECT * FROM public.doctor_claim_invites$$, '42501', NULL,
  'invites are not readable by signed-in users');
SELECT throws_ok(
  $$INSERT INTO public.doctor_accounts (doctor_id, user_id, consent_version, source)
    VALUES ('00000000-0000-4000-8000-0000000002d2', '00000000-0000-0000-0000-0000000002a4', 'v1', 'claim')$$,
  '42501', NULL, 'users cannot write doctor_accounts directly');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
