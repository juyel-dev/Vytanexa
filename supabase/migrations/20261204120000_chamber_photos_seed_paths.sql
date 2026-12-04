-- Preview data: chamber photos may also point at the illustrated seed files shipped with the web app
-- (apps/web/public/seed/chambers). They are removed together with the rest of the fake data before launch
-- (DELETE FROM chamber_photos WHERE storage_path LIKE 'seed/%').
ALTER TABLE public.chamber_photos DROP CONSTRAINT chamber_photos_storage_path_check;
ALTER TABLE public.chamber_photos ADD CONSTRAINT chamber_photos_storage_path_check CHECK (
  storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
  OR storage_path ~ '^seed/chambers/[a-z0-9-]+\.svg$'
);
