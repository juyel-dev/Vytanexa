-- Per-device push delivery records, so an announcement's delivery can be reported and
-- only the devices that failed can be retried (never the ones that already received it).
-- Service-role only: RLS on, no policies, no grants to app roles.

create table if not exists public.push_deliveries (
  notification_id uuid not null references public.notifications(id) on delete cascade,
  subscription_id uuid not null,            -- no FK: the device row may be removed (expired endpoint) while the record stays
  status          text not null check (status in ('sent', 'failed', 'skipped', 'removed')),
  attempts        integer not null default 1 check (attempts >= 1),
  error           text check (char_length(error) <= 200),
  updated_at      timestamptz not null default now(),
  primary key (notification_id, subscription_id)
);

create index if not exists idx_push_deliveries_retry on public.push_deliveries (notification_id)
  where status in ('failed', 'skipped');

alter table public.push_deliveries enable row level security;
revoke all on public.push_deliveries from anon, authenticated;

alter table public.notifications add column if not exists push_retry_at timestamptz;

-- Delivery counts per notification and status; `retryable` = failed/skipped devices with attempts left.
create or replace function public.push_delivery_summary(p_ids uuid[], p_max_attempts integer default 3)
returns table (notification_id uuid, status text, n bigint, retryable bigint)
language sql
stable
security definer
set search_path = public
as $$
  select d.notification_id, d.status, count(*) as n,
         count(*) filter (where d.status in ('failed', 'skipped') and d.attempts < p_max_attempts) as retryable
    from push_deliveries d
   where d.notification_id = any (p_ids)
   group by d.notification_id, d.status;
$$;
revoke all on function public.push_delivery_summary(uuid[], integer) from public, anon, authenticated;

-- Retention: delivery records older than 60 days are no longer useful for retry or reporting.
create or replace function public.prune_push_deliveries() returns integer
language sql
security definer
set search_path = public
as $$
  with d as (delete from push_deliveries where updated_at < now() - interval '60 days' returning 1)
  select count(*)::int from d;
$$;
revoke all on function public.prune_push_deliveries() from public, anon, authenticated;
