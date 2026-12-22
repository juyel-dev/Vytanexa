-- #259 / plan D29: preferred_language will hold full BCP 47 tags (bn-IN, hi-IN, ...).
-- user_lang() now reads the language part and keeps every registry language; callers that have
-- no text for a language already fall through to English. The two functions that repeated the
-- old bn/hi test now call user_lang(). Bodies are otherwise unchanged.

create or replace function public.user_lang(p_user_id uuid) returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
           when split_part(lower(replace(u.preferred_language, '_', '-')), '-', 1)
                in ('en', 'hi', 'bn', 'mr', 'te', 'ta', 'gu', 'kn', 'ml', 'pa', 'or', 'ur')
           then split_part(lower(replace(u.preferred_language, '_', '-')), '-', 1)
           else 'en'
         end
    from (select 1) d
    left join users u on u.id = p_user_id;
$$;

revoke all on function public.user_lang(uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION private.notify_doctor_new_lead()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_owner_user_id uuid;
  v_language text;
  v_title text;
  v_body text;
BEGIN
  IF NEW.status IS DISTINCT FROM 'new'::public.lead_status THEN
    RETURN NEW;
  END IF;

  SELECT da.user_id
    INTO v_owner_user_id
  FROM public.doctor_accounts AS da
  WHERE da.doctor_id = NEW.doctor_id;

  -- A doctor listing may not have an owner yet. Never guess a recipient.
  IF v_owner_user_id IS NULL THEN
    RETURN NEW;
  END IF;

  v_language := public.user_lang(v_owner_user_id);

  v_title := CASE v_language
    WHEN 'bn' THEN 'নতুন রোগীর অনুরোধ এসেছে'
    WHEN 'hi' THEN 'नया मरीज़ अनुरोध आया है'
    ELSE 'You have a new patient request'
  END;

  v_body := CASE v_language
    WHEN 'bn' THEN 'আপনার প্রোফাইলে নতুন যোগাযোগের অনুরোধ এসেছে।'
    WHEN 'hi' THEN 'आपकी प्रोफ़ाइल पर संपर्क का नया अनुरोध आया है।'
    ELSE 'A new contact request was sent to your doctor profile.'
  END;

  INSERT INTO public.notifications (
    type,
    title,
    body,
    target_url,
    target_user_id
  )
  VALUES (
    'personal'::public.notification_type,
    v_title,
    v_body,
    '/doctor/requests',
    v_owner_user_id
  );

  RETURN NEW;
END;
$function$;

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
    v_lang := public.user_lang(r.user_id);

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

-- Old short values become full tags. The app may still write short values; user_lang() accepts both.
update public.users
   set preferred_language = preferred_language || '-IN'
 where preferred_language in ('bn', 'en', 'hi');
