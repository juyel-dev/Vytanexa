-- My Q&A: let a signed-in user list the answers they submitted (issue #148).
-- Mirrors get_my_questions(): a private SECURITY DEFINER query scoped by
-- auth.uid() inside PostgreSQL, wrapped by a public SECURITY INVOKER RPC, so
-- callers need no SELECT on answers.user_id and cannot pass a user id.
--
-- Pending, approved and rejected answers stay visible to their author. The
-- related question's id and title are returned ONLY while that question is
-- public (approved and not deleted); otherwise both are NULL so another
-- user's unpublished question text is never exposed through an answer.

CREATE OR REPLACE FUNCTION private.list_my_answers_impl()
RETURNS TABLE (
  id uuid,
  body text,
  status public.moderation_status,
  created_at timestamptz,
  question_id uuid,
  question_title text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT
    a.id,
    a.body,
    a.status,
    a.created_at,
    CASE
      WHEN q.status = 'approved'::public.moderation_status AND q.deleted_at IS NULL
      THEN q.id
    END,
    CASE
      WHEN q.status = 'approved'::public.moderation_status AND q.deleted_at IS NULL
      THEN q.title
    END
  FROM public.answers AS a
  JOIN public.questions AS q ON q.id = a.question_id
  WHERE auth.uid() IS NOT NULL
    AND a.user_id = auth.uid()
    AND a.deleted_at IS NULL
  ORDER BY a.created_at DESC;
$function$;

REVOKE ALL ON FUNCTION private.list_my_answers_impl()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.list_my_answers_impl()
  TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_answers()
RETURNS TABLE (
  id uuid,
  body text,
  status public.moderation_status,
  created_at timestamptz,
  question_id uuid,
  question_title text
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
  SELECT * FROM private.list_my_answers_impl();
$function$;

REVOKE ALL ON FUNCTION public.get_my_answers()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_answers()
  TO authenticated;
