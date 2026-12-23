-- Tell the owning doctor when a patient cancels their own request.
-- No patient name or phone in the text, so nothing leaks on lock screens.
CREATE OR REPLACE FUNCTION private.notify_doctor_lead_cancelled()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_owner uuid;
  v_lang text;
BEGIN
  SELECT da.user_id INTO v_owner
  FROM public.doctor_accounts AS da
  WHERE da.doctor_id = NEW.doctor_id;

  IF v_owner IS NULL OR v_owner = NEW.user_id THEN
    RETURN NEW;
  END IF;

  v_lang := pg_catalog.left(public.user_lang(v_owner), 2);

  INSERT INTO public.notifications (type, title, body, target_url, target_user_id)
  VALUES (
    'personal'::public.notification_type,
    CASE v_lang WHEN 'bn' THEN 'রোগী একটি অনুরোধ বাতিল করেছেন' WHEN 'hi' THEN 'मरीज़ ने एक अनुरोध रद्द किया है' ELSE 'A patient cancelled a request' END,
    CASE v_lang WHEN 'bn' THEN 'এই অনুরোধের জন্য আর ফোন করতে হবে না।' WHEN 'hi' THEN 'इस अनुरोध के लिए अब कॉल करने की ज़रूरत नहीं है।' ELSE 'You no longer need to call for this request.' END,
    '/doctor/requests/' || NEW.id::text,
    v_owner
  );
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.notify_doctor_lead_cancelled() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS leads_notify_doctor_cancelled ON public.leads;
CREATE TRIGGER leads_notify_doctor_cancelled
  AFTER UPDATE OF status ON public.leads
  FOR EACH ROW
  WHEN (NEW.status = 'cancelled'::public.lead_status
        AND OLD.status IS DISTINCT FROM NEW.status
        AND NEW.user_id = auth.uid())
  EXECUTE FUNCTION private.notify_doctor_lead_cancelled();
