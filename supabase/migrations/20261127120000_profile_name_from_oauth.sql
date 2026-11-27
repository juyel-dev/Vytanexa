-- New sign-ups through Google (or any OAuth provider) start with their display name filled in,
-- so the account page and community show a name instead of the "User" placeholder.
-- The name stays editable in /account/profile; the provider avatar is read from the session
-- (auth user_metadata) at render time and is not copied into our tables.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.users (id, phone, email, name)
  VALUES (
    NEW.id,
    NEW.phone,
    NEW.email,
    NULLIF(left(btrim(COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', '')), 100), '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;

-- One-time backfill for accounts created before this change (only where no name was set).
UPDATE public.users u
SET name = NULLIF(left(btrim(COALESCE(a.raw_user_meta_data->>'full_name', a.raw_user_meta_data->>'name', '')), 100), '')
FROM auth.users a
WHERE a.id = u.id
  AND (u.name IS NULL OR btrim(u.name) = '')
  AND NULLIF(btrim(COALESCE(a.raw_user_meta_data->>'full_name', a.raw_user_meta_data->>'name', '')), '') IS NOT NULL;
