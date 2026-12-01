-- Inbox state for page_submissions (#118): who handled a form submission and when.
--   handled_at : set when an admin marks the submission as handled; NULL = still new
--   handled_by : the admin who did it (kept as NULL if that admin is later removed)
-- Admin reads/updates go through the service role; the public keeps its write-only drop box.

alter table public.page_submissions
  add column if not exists handled_at timestamptz,
  add column if not exists handled_by uuid references public.admin_users(id) on delete set null;

-- Newest-first listing per page, and the "New" filter (unhandled only).
create index if not exists idx_page_submissions_page_created
  on public.page_submissions (page_id, created_at desc);
create index if not exists idx_page_submissions_page_new
  on public.page_submissions (page_id, created_at desc) where handled_at is null;

-- The public drop box must not be able to pre-mark its own rows as handled
-- (that would hide a submission from the "New" filter). Everything else about the
-- policy is unchanged: public INSERT only, no public SELECT/UPDATE/DELETE policy.
drop policy if exists page_submissions_public_insert on public.page_submissions;
create policy page_submissions_public_insert on public.page_submissions
  for insert with check (handled_at is null and handled_by is null);
