-- #207: stored push endpoints were attacker-controlled outbound destinations.
--   * only real browser push-service hosts may be registered (allowlist)
--   * re-registering an existing endpoint requires proof of the device's auth
--     secret (or being its signed-in owner) so it cannot be hijacked
--   * unsubscribe is owner/proof bound
--   * existing non-conforming rows are quarantined (kept for audit, never sent)

ALTER TABLE public.push_subscriptions ADD COLUMN IF NOT EXISTS quarantined_at timestamptz;

CREATE OR REPLACE FUNCTION private.is_allowed_push_endpoint(p_endpoint text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT p_endpoint IS NOT NULL
    AND pg_catalog.length(p_endpoint) BETWEEN 20 AND 2048
    -- scheme + bare lowercase host (no userinfo, no IP literal chars beyond [a-z0-9.-]) + optional :443 + path
    AND p_endpoint ~ '^https://[a-z0-9.-]+(:443)?/[^[:space:]#\\]*$'
    AND pg_catalog.substring(p_endpoint, '^https://([a-z0-9.-]+)') ~ ANY (ARRAY[
      '^fcm\.googleapis\.com$',
      '^updates\.push\.services\.mozilla\.com$',
      '^([a-z0-9-]+\.)?push\.apple\.com$',
      '^[a-z0-9-]+\.notify\.windows\.com$'
    ]);
$$;
REVOKE ALL ON FUNCTION private.is_allowed_push_endpoint(text) FROM PUBLIC, anon, authenticated, service_role;

-- Audit + quarantine whatever already violates the policy.
UPDATE public.push_subscriptions
SET quarantined_at = now()
WHERE quarantined_at IS NULL AND NOT private.is_allowed_push_endpoint(endpoint);

CREATE OR REPLACE FUNCTION public.register_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text,
  p_locale text DEFAULT NULL, p_user_agent text DEFAULT NULL
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rows integer;
BEGIN
  IF NOT private.is_allowed_push_endpoint(p_endpoint) THEN
    RETURN 'invalid_endpoint';
  END IF;
  IF p_p256dh IS NULL OR char_length(p_p256dh) NOT BETWEEN 20 AND 256
     OR p_auth IS NULL OR char_length(p_auth) NOT BETWEEN 8 AND 128 THEN
    RETURN 'invalid_keys';
  END IF;
  IF NOT check_rate_limit('push_sub:' || md5(p_endpoint), 20, interval '1 hour') THEN
    RETURN 'rate_limited';
  END IF;

  INSERT INTO push_subscriptions (endpoint, p256dh, auth, user_id, locale, user_agent)
  VALUES (p_endpoint, p_p256dh, p_auth, auth.uid(),
          CASE WHEN p_locale IN ('bn', 'en', 'hi') THEN p_locale END,
          left(p_user_agent, 300))
  ON CONFLICT (endpoint) DO UPDATE
    SET p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        user_id = auth.uid(),
        locale = coalesce(EXCLUDED.locale, push_subscriptions.locale),
        user_agent = coalesce(EXCLUDED.user_agent, push_subscriptions.user_agent),
        failed_count = 0,
        last_seen_at = now()
    -- Only the device that holds the existing auth secret, or the signed-in
    -- owner, may refresh an endpoint that is already registered.
    WHERE push_subscriptions.auth = EXCLUDED.auth
       OR (auth.uid() IS NOT NULL AND push_subscriptions.user_id = auth.uid());
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RETURN 'not_owner';
  END IF;
  RETURN 'ok';
END;
$$;

-- Legacy one-argument unsubscribe: signed-in owner only.
CREATE OR REPLACE FUNCTION public.unregister_push_subscription(p_endpoint text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    DELETE FROM push_subscriptions WHERE endpoint = p_endpoint AND user_id = auth.uid();
  END IF;
  RETURN 'ok';
END;
$$;

-- Device unsubscribe: proves possession of the subscription's auth secret and,
-- when the row is linked to a user, never lets a different signed-in user delete it.
CREATE OR REPLACE FUNCTION public.unregister_push_subscription(p_endpoint text, p_auth text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_auth IS NOT NULL AND char_length(p_auth) BETWEEN 8 AND 128 THEN
    DELETE FROM push_subscriptions
    WHERE endpoint = p_endpoint
      AND auth = p_auth
      AND (user_id IS NULL OR auth.uid() IS NULL OR user_id = auth.uid());
  END IF;
  RETURN 'ok';  -- same answer whether or not a row matched
END;
$$;

REVOKE ALL ON FUNCTION public.unregister_push_subscription(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.unregister_push_subscription(text, text) TO anon, authenticated;
