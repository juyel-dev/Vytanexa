-- #207: push endpoint allowlist, owner/proof-bound refresh and unsubscribe, quarantine.
-- Run via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(19);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-0000000007a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-push-1@example.com'),
  ('00000000-0000-0000-0000-0000000007a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-push-2@example.com');

-- Allowlist function
SELECT ok(private.is_allowed_push_endpoint('https://fcm.googleapis.com/fcm/send/abc123def456'), 'FCM allowed');
SELECT ok(private.is_allowed_push_endpoint('https://updates.push.services.mozilla.com/wpush/v2/abcdefgh'), 'Mozilla allowed');
SELECT ok(private.is_allowed_push_endpoint('https://web.push.apple.com/QabcdefGHIJKL'), 'Apple allowed');
SELECT ok(private.is_allowed_push_endpoint('https://wns2-par02p.notify.windows.com/w/?token=abc'), 'WNS allowed');
SELECT ok(NOT private.is_allowed_push_endpoint('https://example.com/push/abcdefghij'), 'arbitrary host rejected');
SELECT ok(NOT private.is_allowed_push_endpoint('https://169.254.169.254/latest/meta-data/'), 'link-local IP rejected');
SELECT ok(NOT private.is_allowed_push_endpoint('https://127.0.0.1/abcdefghijklmnop'), 'loopback rejected');
SELECT ok(NOT private.is_allowed_push_endpoint('https://fcm.googleapis.com.evil.com/fcm/send/abc'), 'suffix trick rejected');
SELECT ok(NOT private.is_allowed_push_endpoint('https://fcm.googleapis.com@evil.com/fcm/send/abc'), 'userinfo trick rejected');
SELECT ok(NOT private.is_allowed_push_endpoint('https://fcm.googleapis.com:8443/fcm/send/abcdefg'), 'non-443 port rejected');
SELECT ok(NOT private.is_allowed_push_endpoint('http://fcm.googleapis.com/fcm/send/abcdefghij'), 'plain http rejected');

-- Registration
SET LOCAL ROLE anon;
SELECT is(public.register_push_subscription('https://evil.example/abcdefghijklmnop', repeat('p', 30), repeat('a', 16)),
  'invalid_endpoint', 'anon cannot register a non-provider endpoint');
SELECT is(public.register_push_subscription('https://fcm.googleapis.com/fcm/send/pgtap-guest-1', repeat('p', 30), repeat('a', 16)),
  'ok', 'guest can register a provider endpoint');
SELECT is(public.register_push_subscription('https://fcm.googleapis.com/fcm/send/pgtap-guest-1', repeat('q', 30), repeat('b', 16)),
  'not_owner', 'cannot overwrite an endpoint without its auth secret');
SELECT is(public.register_push_subscription('https://fcm.googleapis.com/fcm/send/pgtap-guest-1', repeat('p', 30), repeat('a', 16)),
  'ok', 'device holding the auth secret can refresh');

-- Unsubscribe
DO $$ BEGIN PERFORM public.unregister_push_subscription('https://fcm.googleapis.com/fcm/send/pgtap-guest-1', repeat('z', 16)); END $$;
RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.push_subscriptions WHERE endpoint = 'https://fcm.googleapis.com/fcm/send/pgtap-guest-1'), 1,
  'wrong auth secret does not delete');
SET LOCAL ROLE anon;
DO $$ BEGIN PERFORM public.unregister_push_subscription('https://fcm.googleapis.com/fcm/send/pgtap-guest-1'); END $$;
RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.push_subscriptions WHERE endpoint = 'https://fcm.googleapis.com/fcm/send/pgtap-guest-1'), 1,
  'legacy one-arg unsubscribe cannot delete as a guest');

-- Cross-user
INSERT INTO public.push_subscriptions (endpoint, p256dh, auth, user_id)
VALUES ('https://fcm.googleapis.com/fcm/send/pgtap-user-1', repeat('p', 30), repeat('c', 16), '00000000-0000-0000-0000-0000000007a1');
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000007a2', true);
DO $$ BEGIN PERFORM public.unregister_push_subscription('https://fcm.googleapis.com/fcm/send/pgtap-user-1', repeat('c', 16)); END $$;
DO $$ BEGIN PERFORM public.unregister_push_subscription('https://fcm.googleapis.com/fcm/send/pgtap-user-1'); END $$;
RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.push_subscriptions WHERE endpoint = 'https://fcm.googleapis.com/fcm/send/pgtap-user-1'), 1,
  'another signed-in user cannot unsubscribe it, even knowing the auth secret');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000007a1', true);
DO $$ BEGIN PERFORM public.unregister_push_subscription('https://fcm.googleapis.com/fcm/send/pgtap-user-1'); END $$;
RESET ROLE;
SELECT is((SELECT count(*)::int FROM public.push_subscriptions WHERE endpoint = 'https://fcm.googleapis.com/fcm/send/pgtap-user-1'), 0,
  'the owner can unsubscribe');

SELECT * FROM finish();
ROLLBACK;
