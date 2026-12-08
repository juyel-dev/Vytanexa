-- #208: donor RPCs must reject a still-valid JWT whose session/account is gone.
-- Run via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(10);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000008a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dr-1@example.com'),
  ('00000000-0000-0000-0000-0000000008a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-dr-2@example.com');
INSERT INTO auth.sessions (id, user_id) VALUES
  ('00000000-0000-0000-0000-0000000008b1', '00000000-0000-0000-0000-0000000008a1'),
  ('00000000-0000-0000-0000-0000000008b2', '00000000-0000-0000-0000-0000000008a2');

INSERT INTO public.locations (id, type, slug, name_translations)
VALUES ('00000000-0000-4000-8000-0000000008c1', 'state'::public.location_type, 'pgtap-dr-loc', '{"en":"DR"}'::jsonb);
INSERT INTO public.blood_donors (id, name, phone, blood_group, location_id, consent_contact, verification_status)
VALUES ('00000000-0000-4000-8000-0000000008d1', 'PgTAP Donor', '9000000001', 'O+', '00000000-0000-4000-8000-0000000008c1', true, 'verified');

-- Active user with a live session
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000008a1","session_id":"00000000-0000-0000-0000-0000000008b1","role":"authenticated"}', true);
SELECT is((SELECT count(*)::int FROM public.list_blood_donors()), 1, 'active session lists donors');
SELECT is(public.get_donor_phone('00000000-0000-4000-8000-0000000008d1'), '9000000001', 'active session reveals phone');

-- Token without session_id but account exists (older tokens)
SELECT pg_catalog.set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000008a2","role":"authenticated"}', true);
SELECT is((SELECT count(*)::int FROM public.list_blood_donors()), 1, 'token without session_id still works while account exists');

-- Session deleted (sign-out everywhere) but JWT still unexpired
RESET ROLE;
DELETE FROM auth.sessions WHERE id = '00000000-0000-0000-0000-0000000008b1';
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000008a1","session_id":"00000000-0000-0000-0000-0000000008b1","role":"authenticated"}', true);
SELECT is((SELECT count(*)::int FROM public.list_blood_donors()), 0, 'deleted session cannot list donors');
SELECT throws_ok($$SELECT public.get_donor_phone('00000000-0000-4000-8000-0000000008d1')$$,
  'authentication_required', 'deleted session cannot reveal phone');

-- Session id of someone else's session does not authorise this user
SELECT pg_catalog.set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000008a1","session_id":"00000000-0000-0000-0000-0000000008b2","role":"authenticated"}', true);
SELECT is((SELECT count(*)::int FROM public.list_blood_donors()), 0, 'session of another user is rejected');

-- Account deleted
RESET ROLE;
DELETE FROM auth.users WHERE id = '00000000-0000-0000-0000-0000000008a2';
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000008a2","role":"authenticated"}', true);
SELECT is((SELECT count(*)::int FROM public.list_blood_donors()), 0, 'deleted account (no session_id) cannot list donors');
SELECT throws_ok($$SELECT public.get_donor_phone('00000000-0000-4000-8000-0000000008d1')$$,
  'authentication_required', 'deleted account cannot reveal phone');

RESET ROLE;
SELECT is(private.consume_donor_phone_rate_limit('00000000-0000-0000-0000-0000000008a2'::uuid), false,
  'rate limiter refuses a user that no longer exists');
SELECT * FROM finish();
ROLLBACK;
