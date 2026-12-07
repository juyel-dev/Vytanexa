-- #206 follow-up: all application callers now use rate_limit_consume /
-- rate_limit_consume_service. The legacy generic function stays only for
-- in-database SECURITY DEFINER callers (owner keeps EXECUTE), so remove every
-- API-role grant.
REVOKE ALL ON FUNCTION public.check_rate_limit(text, integer, interval)
  FROM PUBLIC, anon, authenticated, service_role;
