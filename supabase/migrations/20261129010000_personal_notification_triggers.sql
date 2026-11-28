-- Personal notifications for real account events:
--   1. A question the user asked gets an approved answer.
--   2. A request (lead) the user made changes status to contacted / completed / cancelled.
-- Done in the database so every path (admin panel, MCP agent actions, moderation) behaves the same.
-- Only signed-in users (user_id not null) are notified. Text follows users.preferred_language
-- (bn / hi, default en). Repeats of the same message within an hour are suppressed.
-- These rows are in-app notifications; they do not trigger Web Push by themselves.

create or replace function public.notify_personal(
  p_user_id uuid, p_title text, p_body text, p_target_url text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null then
    return;
  end if;
  if exists (
    select 1 from notifications
     where type = 'personal'
       and target_user_id = p_user_id
       and title = p_title
       and coalesce(target_url, '') = coalesce(p_target_url, '')
       and created_at > now() - interval '1 hour'
  ) then
    return;
  end if;
  insert into notifications (type, title, body, target_url, target_user_id)
  values ('personal', p_title, p_body, p_target_url, p_user_id);
end;
$$;

revoke all on function public.notify_personal(uuid, text, text, text) from public, anon, authenticated;

create or replace function public.user_lang(p_user_id uuid) returns text
language sql
stable
security definer
set search_path = public
as $$
  select case when u.preferred_language in ('bn', 'hi') then u.preferred_language else 'en' end
    from (select 1) d
    left join users u on u.id = p_user_id;
$$;

revoke all on function public.user_lang(uuid) from public, anon, authenticated;

-- 1. Answer approved -> notify the question's author ---------------------------------------
create or replace function public.trg_answer_notify_author()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_title text;
  v_lang text;
begin
  if new.status <> 'approved' or new.deleted_at is not null then
    return null;
  end if;
  if tg_op = 'UPDATE' and old.status = 'approved' then
    return null; -- already announced
  end if;

  select q.user_id, q.title into v_user, v_title from questions q where q.id = new.question_id;
  if v_user is null then
    return null;
  end if;

  v_lang := public.user_lang(v_user);
  perform public.notify_personal(
    v_user,
    case v_lang when 'bn' then 'আপনার প্রশ্নের উত্তর এসেছে'
                when 'hi' then 'आपके सवाल का जवाब आया है'
                else 'Your question has an answer' end,
    left(v_title, 140),
    '/community/qa/' || new.question_id::text
  );
  return null;
end;
$$;

drop trigger if exists answers_notify_author on public.answers;
create trigger answers_notify_author
  after insert or update of status on public.answers
  for each row execute function public.trg_answer_notify_author();

-- 2. Lead status change -> notify the requester ----------------------------------------------
create or replace function public.trg_lead_notify_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_lang text;
  v_title text;
  v_body text;
begin
  if new.user_id is null or new.status is not distinct from old.status then
    return null;
  end if;
  if new.status not in ('contacted', 'completed', 'cancelled') then
    return null; -- 'new' and 'spam' are not user-facing updates
  end if;

  select coalesce(d.name_translations ->> 'en', d.slug) into v_name from doctors d where d.id = new.doctor_id;
  v_lang := public.user_lang(new.user_id);

  v_title := case new.status
    when 'contacted' then case v_lang when 'bn' then 'আপনার অনুরোধে যোগাযোগ করা হয়েছে' when 'hi' then 'आपके अनुरोध पर संपर्क किया गया' else 'We contacted you about your request' end
    when 'completed' then case v_lang when 'bn' then 'আপনার অনুরোধ সম্পন্ন হয়েছে' when 'hi' then 'आपका अनुरोध पूरा हुआ' else 'Your request is completed' end
    else case v_lang when 'bn' then 'আপনার অনুরোধ বাতিল হয়েছে' when 'hi' then 'आपका अनुरोध रद्द किया गया' else 'Your request was cancelled' end
  end;
  v_body := coalesce(v_name, '');

  perform public.notify_personal(new.user_id, v_title, left(v_body, 140), '/account/history');
  return null;
end;
$$;

drop trigger if exists leads_notify_status on public.leads;
create trigger leads_notify_status
  after update of status on public.leads
  for each row execute function public.trg_lead_notify_status();
