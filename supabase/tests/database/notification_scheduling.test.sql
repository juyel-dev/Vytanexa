-- Announcement visibility: drafts, scheduled and expired broadcasts are hidden from users.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(8);

INSERT INTO public.notifications (type, title, body, is_draft, publish_at, expires_at, is_active) VALUES
  ('general', 'pgtap-live',      'b', false, NULL,                       NULL,                      true),
  ('general', 'pgtap-draft',     'b', true,  NULL,                       NULL,                      true),
  ('general', 'pgtap-future',    'b', false, now() + interval '1 day',   NULL,                      true),
  ('general', 'pgtap-due',       'b', false, now() - interval '1 hour',  NULL,                      true),
  ('general', 'pgtap-expired',   'b', false, NULL,                       now() - interval '1 hour', true),
  ('general', 'pgtap-inactive',  'b', false, NULL,                       NULL,                      false),
  ('emergency', 'pgtap-emerg-draft', 'b', true, NULL,                    NULL,                      true);

SET LOCAL ROLE anon;
SELECT is((SELECT count(*)::int FROM public.notifications WHERE title = 'pgtap-live'), 1, 'a live broadcast is visible');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE title = 'pgtap-draft'), 0, 'a draft is hidden');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE title = 'pgtap-future'), 0, 'a scheduled broadcast is hidden until its time');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE title = 'pgtap-due'), 1, 'a scheduled broadcast whose time has come is visible');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE title = 'pgtap-expired'), 0, 'an expired broadcast is hidden');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE title = 'pgtap-inactive'), 0, 'an inactive broadcast is hidden');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE title = 'pgtap-emerg-draft'), 0, 'an emergency draft is hidden too');
RESET ROLE;

-- Rows that existed before the migration count as already pushed (no mass re-send).
SELECT ok(NOT EXISTS (SELECT 1 FROM public.notifications WHERE title NOT LIKE 'pgtap-%' AND push_dispatched_at IS NULL),
  'pre-existing notifications are marked as dispatched');

SELECT * FROM finish();
ROLLBACK;
