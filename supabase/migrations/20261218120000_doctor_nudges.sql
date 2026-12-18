-- #297 Doctor nudges: (1) one push when a patient request has waited 2+ hours with no answer,
-- (2) one morning digest when the doctor has requests waiting.
--
-- Called by an external scheduler (Google Apps Script) through the admin cron route, which then
-- sends the push for every notification this function creates. Rules, all enforced here:
--   * only requests still `new` count (contacted, completed, cancelled, spam never nudge)
--   * a request is nudged at most once, ever (doctor_nudge_log)
--   * a doctor gets at most one nudge and one digest per IST day
--   * nudges only between 08:00 and 21:00 IST; digests only between 06:00 and 12:00 IST
--   * requests older than 7 days are not nudged (a first run must not flood anyone)
--   * a doctor can switch both off: users.notification_prefs.doctor_nudges = false
--   * text follows users.preferred_language and never contains patient details
-- The function only creates in-app notification rows. It does not send push itself.

CREATE TABLE public.doctor_nudge_log (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind            text NOT NULL CHECK (kind IN ('nudge', 'digest')),
  doctor_id       uuid NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  lead_id         uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  on_date         date NOT NULL,
  notification_id uuid REFERENCES public.notifications(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT doctor_nudge_log_lead_required CHECK ((kind = 'nudge') = (lead_id IS NOT NULL))
);

-- A request is nudged once; a doctor gets one digest per day.
CREATE UNIQUE INDEX doctor_nudge_log_lead_once ON public.doctor_nudge_log (lead_id) WHERE kind = 'nudge';
CREATE UNIQUE INDEX doctor_nudge_log_digest_daily ON public.doctor_nudge_log (doctor_id, on_date) WHERE kind = 'digest';
CREATE INDEX doctor_nudge_log_doctor_day ON public.doctor_nudge_log (doctor_id, on_date, kind);

ALTER TABLE public.doctor_nudge_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.doctor_nudge_log FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.enqueue_doctor_nudges_impl(p_mode text, p_now timestamptz DEFAULT now())
RETURNS TABLE (
  notification_id uuid,
  type            text,
  title           text,
  body            text,
  target_url      text,
  target_user_id  uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_today date := (p_now AT TIME ZONE 'Asia/Kolkata')::date;
  v_hour  integer := EXTRACT(hour FROM (p_now AT TIME ZONE 'Asia/Kolkata'))::integer;
  r       record;
  v_lang  text;
  v_title text;
  v_body  text;
  v_nid   uuid;
BEGIN
  IF p_mode IS NULL OR p_mode NOT IN ('nudge', 'digest') THEN
    RAISE EXCEPTION 'invalid_mode' USING ERRCODE = '22023';
  END IF;

  -- Two overlapping callers must not both pick the same doctor.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('doctor_nudges'));

  IF p_mode = 'nudge' AND (v_hour < 8 OR v_hour >= 21) THEN
    RETURN;
  END IF;
  IF p_mode = 'digest' AND (v_hour < 6 OR v_hour >= 12) THEN
    RETURN;
  END IF;

  FOR r IN
    SELECT da.doctor_id,
           da.user_id,
           pg_catalog.count(*)::integer AS n,
           pg_catalog.array_agg(l.id) AS lead_ids
      FROM public.leads AS l
      JOIN public.doctor_accounts AS da ON da.doctor_id = l.doctor_id
      JOIN public.users AS u ON u.id = da.user_id
     WHERE l.status = 'new'::public.lead_status
       AND COALESCE(u.notification_prefs ->> 'doctor_nudges', 'true') <> 'false'
       AND (
         p_mode = 'digest'
         OR (
           l.created_at <= p_now - interval '2 hours'
           AND l.created_at > p_now - interval '7 days'
           AND NOT EXISTS (
             SELECT 1 FROM public.doctor_nudge_log AS g
              WHERE g.lead_id = l.id AND g.kind = 'nudge'
           )
         )
       )
       AND NOT EXISTS (
         SELECT 1 FROM public.doctor_nudge_log AS g
          WHERE g.doctor_id = l.doctor_id AND g.on_date = v_today AND g.kind = p_mode
       )
     GROUP BY da.doctor_id, da.user_id
  LOOP
    SELECT CASE WHEN u.preferred_language IN ('bn', 'hi') THEN u.preferred_language ELSE 'en' END
      INTO v_lang
      FROM public.users AS u
     WHERE u.id = r.user_id;
    v_lang := COALESCE(v_lang, 'en');

    IF p_mode = 'nudge' THEN
      v_title := CASE v_lang
        WHEN 'bn' THEN CASE WHEN r.n = 1 THEN 'একটি রোগীর অনুরোধ আপনার সাড়ার অপেক্ষায়'
                            ELSE r.n::text || 'টি রোগীর অনুরোধ আপনার সাড়ার অপেক্ষায়' END
        WHEN 'hi' THEN CASE WHEN r.n = 1 THEN 'एक मरीज़ अनुरोध आपके जवाब का इंतज़ार कर रहा है'
                            ELSE r.n::text || ' मरीज़ अनुरोध आपके जवाब का इंतज़ार कर रहे हैं' END
        ELSE CASE WHEN r.n = 1 THEN 'A patient request is waiting for your reply'
                  ELSE r.n::text || ' patient requests are waiting for your reply' END
      END;
      v_body := CASE v_lang
        WHEN 'bn' THEN 'রোগীকে বেশি অপেক্ষা করাবেন না। এখনই সাড়া দিন।'
        WHEN 'hi' THEN 'मरीज़ को ज़्यादा इंतज़ार न कराएँ। अभी जवाब दें।'
        ELSE 'Reply soon so the patient is not left waiting.'
      END;
    ELSE
      v_title := CASE v_lang
        WHEN 'bn' THEN CASE WHEN r.n = 1 THEN 'আজ সাড়া দেওয়ার মতো একটি রোগীর অনুরোধ আছে'
                            ELSE 'আজ সাড়া দেওয়ার মতো ' || r.n::text || 'টি রোগীর অনুরোধ আছে' END
        WHEN 'hi' THEN CASE WHEN r.n = 1 THEN 'आज जवाब देने के लिए एक मरीज़ अनुरोध है'
                            ELSE 'आज जवाब देने के लिए ' || r.n::text || ' मरीज़ अनुरोध हैं' END
        ELSE CASE WHEN r.n = 1 THEN '1 patient request to answer today'
                  ELSE r.n::text || ' patient requests to answer today' END
      END;
      v_body := CASE v_lang
        WHEN 'bn' THEN 'অনুরোধের তালিকা খুলে সাড়া দিন।'
        WHEN 'hi' THEN 'अनुरोध सूची खोलकर जवाब दें।'
        ELSE 'Open your requests to reply.'
      END;
    END IF;

    INSERT INTO public.notifications (type, title, body, target_url, target_user_id)
    VALUES ('personal'::public.notification_type, v_title, v_body, '/doctor/requests', r.user_id)
    RETURNING id INTO v_nid;

    IF p_mode = 'nudge' THEN
      INSERT INTO public.doctor_nudge_log (kind, doctor_id, lead_id, on_date, notification_id)
      SELECT 'nudge', r.doctor_id, x, v_today, v_nid FROM pg_catalog.unnest(r.lead_ids) AS x;
    ELSE
      INSERT INTO public.doctor_nudge_log (kind, doctor_id, lead_id, on_date, notification_id)
      VALUES ('digest', r.doctor_id, NULL, v_today, v_nid);
    END IF;

    notification_id := v_nid;
    type := 'personal';
    title := v_title;
    body := v_body;
    target_url := '/doctor/requests';
    target_user_id := r.user_id;
    RETURN NEXT;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION private.enqueue_doctor_nudges_impl(text, timestamptz)
  FROM PUBLIC, anon, authenticated, service_role;

-- Admin cron entry point (service role only).
CREATE OR REPLACE FUNCTION public.enqueue_doctor_nudges(p_mode text)
RETURNS TABLE (
  notification_id uuid,
  type            text,
  title           text,
  body            text,
  target_url      text,
  target_user_id  uuid
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT * FROM private.enqueue_doctor_nudges_impl(p_mode, pg_catalog.now());
$$;
REVOKE ALL ON FUNCTION public.enqueue_doctor_nudges(text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.enqueue_doctor_nudges(text) TO service_role;
