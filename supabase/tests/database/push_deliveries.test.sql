-- Push delivery records: counts, retryable devices, privacy and retention.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(7);

INSERT INTO public.notifications (id, type, title, body) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'general', 'pgtap-push', 'b');

INSERT INTO public.push_deliveries (notification_id, subscription_id, status, attempts) VALUES
  ('00000000-0000-0000-0000-0000000000a1', gen_random_uuid(), 'sent',    1),
  ('00000000-0000-0000-0000-0000000000a1', gen_random_uuid(), 'sent',    1),
  ('00000000-0000-0000-0000-0000000000a1', gen_random_uuid(), 'failed',  1),
  ('00000000-0000-0000-0000-0000000000a1', gen_random_uuid(), 'failed',  3),
  ('00000000-0000-0000-0000-0000000000a1', gen_random_uuid(), 'skipped', 1),
  ('00000000-0000-0000-0000-0000000000a1', gen_random_uuid(), 'removed', 1);

SELECT is((SELECT n::int FROM public.push_delivery_summary(ARRAY['00000000-0000-0000-0000-0000000000a1']::uuid[]) WHERE status = 'sent'), 2, 'summary counts sent devices');
SELECT is((SELECT retryable::int FROM public.push_delivery_summary(ARRAY['00000000-0000-0000-0000-0000000000a1']::uuid[]) WHERE status = 'failed'), 1, 'a failed device with attempts left is retryable, one at the limit is not');
SELECT is((SELECT retryable::int FROM public.push_delivery_summary(ARRAY['00000000-0000-0000-0000-0000000000a1']::uuid[]) WHERE status = 'skipped'), 1, 'a skipped device is retryable');
SELECT is((SELECT retryable::int FROM public.push_delivery_summary(ARRAY['00000000-0000-0000-0000-0000000000a1']::uuid[]) WHERE status = 'sent'), 0, 'a delivered device is never retryable');

-- Private to the service role.
SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT count(*) FROM public.push_deliveries$$, '42501', NULL, 'anon cannot read delivery records');
SELECT throws_ok($$SELECT * FROM public.push_delivery_summary(ARRAY[]::uuid[])$$, '42501', NULL, 'anon cannot call the summary');
RESET ROLE;

-- Retention.
UPDATE public.push_deliveries SET updated_at = now() - interval '61 days' WHERE status = 'removed';
SELECT is(public.prune_push_deliveries(), 1, 'records older than 60 days are pruned');

SELECT * FROM finish();
ROLLBACK;
