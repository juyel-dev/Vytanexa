-- user_lang() accepts short codes and full tags, and falls back to English.
-- Run only against the disposable local stack via: npm run db:test

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(7);

INSERT INTO auth.users (id, instance_id, aud, role, email) VALUES
  ('00000000-0000-0000-0000-000000000e01', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pgtap-lang@example.com');
INSERT INTO public.users (id) VALUES ('00000000-0000-0000-0000-000000000e01') ON CONFLICT (id) DO NOTHING;

UPDATE public.users SET preferred_language = 'bn' WHERE id = '00000000-0000-0000-0000-000000000e01';
SELECT is(public.user_lang('00000000-0000-0000-0000-000000000e01'), 'bn', 'short bn');
UPDATE public.users SET preferred_language = 'bn-IN' WHERE id = '00000000-0000-0000-0000-000000000e01';
SELECT is(public.user_lang('00000000-0000-0000-0000-000000000e01'), 'bn', 'full bn-IN');
UPDATE public.users SET preferred_language = 'hi-IN' WHERE id = '00000000-0000-0000-0000-000000000e01';
SELECT is(public.user_lang('00000000-0000-0000-0000-000000000e01'), 'hi', 'full hi-IN');
UPDATE public.users SET preferred_language = 'mr-IN' WHERE id = '00000000-0000-0000-0000-000000000e01';
SELECT is(public.user_lang('00000000-0000-0000-0000-000000000e01'), 'mr', 'registry language mr-IN');
UPDATE public.users SET preferred_language = 'xx' WHERE id = '00000000-0000-0000-0000-000000000e01';
SELECT is(public.user_lang('00000000-0000-0000-0000-000000000e01'), 'en', 'unknown code falls back');
SELECT is(public.user_lang(NULL), 'en', 'null user falls back');
SELECT is(public.user_lang('00000000-0000-0000-0000-000000000eff'), 'en', 'missing user falls back');

SELECT * FROM finish();
ROLLBACK;
