-- Notify the owning doctor when a new patient contact request is created.
-- This is an in-app personal notification only; it does not send Web Push.
-- Patient names, phone numbers and messages are intentionally excluded from
-- notification text so they are not exposed on lock screens or previews.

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

  SELECT CASE
    WHEN u.preferred_language IN ('bn', 'hi') THEN u.preferred_language
    ELSE 'en'
  END
    INTO v_language
  FROM public.users AS u
  WHERE u.id = v_owner_user_id;

  v_language := COALESCE(v_language, 'en');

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

REVOKE ALL ON FUNCTION private.notify_doctor_new_lead()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS leads_notify_doctor_new_request ON public.leads;
CREATE TRIGGER leads_notify_doctor_new_request
  AFTER INSERT ON public.leads
  FOR EACH ROW
  WHEN (NEW.status = 'new'::public.lead_status)
  EXECUTE FUNCTION private.notify_doctor_new_lead();
