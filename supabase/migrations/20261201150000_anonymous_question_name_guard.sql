-- OpenCode report B3: an anonymous question must never carry an author name,
-- whatever path wrote it. Mask instead of reject so no writer can break.
CREATE OR REPLACE FUNCTION public.questions_mask_anonymous_name()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  IF NEW.is_anonymous THEN
    NEW.author_name := NULL;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.questions_mask_anonymous_name() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_questions_mask_anonymous_name ON public.questions;
CREATE TRIGGER trg_questions_mask_anonymous_name
  BEFORE INSERT OR UPDATE OF is_anonymous, author_name ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.questions_mask_anonymous_name();

-- Clean existing rows (fires the trigger).
UPDATE public.questions SET is_anonymous = is_anonymous WHERE is_anonymous AND author_name IS NOT NULL;
