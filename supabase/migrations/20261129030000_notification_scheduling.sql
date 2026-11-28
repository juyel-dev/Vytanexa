-- Announcement drafts, scheduled publication and push-dispatch bookkeeping.
--   is_draft        : saved but never shown to users
--   publish_at      : when set, the notification becomes visible at that time (no cron needed for in-app)
--   push_dispatched_at / push_result : when Web Push for this notification was sent, and the outcome
--   updated_at      : last edit
-- Existing rows were already delivered, so they are marked as dispatched to avoid a re-send.

alter table public.notifications
  add column if not exists is_draft boolean not null default false,
  add column if not exists publish_at timestamptz,
  add column if not exists push_dispatched_at timestamptz,
  add column if not exists push_result jsonb,
  add column if not exists updated_at timestamptz not null default now();

update public.notifications set push_dispatched_at = created_at where push_dispatched_at is null;

drop trigger if exists trg_notifications_updated_at on public.notifications;
create trigger trg_notifications_updated_at before update on public.notifications
  for each row execute function public.set_updated_at();

-- Scheduled items waiting for their push.
create index if not exists idx_notif_due on public.notifications (publish_at)
  where publish_at is not null and push_dispatched_at is null and not is_draft;

-- Users only see broadcasts that are published (not draft, publish time reached) and not expired.
drop policy if exists notifications_read on public.notifications;
create policy notifications_read on public.notifications
  for select using (
    (type in ('general', 'emergency')
      and is_active = true
      and not is_draft
      and (publish_at is null or publish_at <= now())
      and (expires_at is null or expires_at > now()))
    or (type = 'personal' and target_user_id = (select auth.uid()))
  );
