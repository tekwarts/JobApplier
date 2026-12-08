-- Admins added from the admin page. The owners (ADMIN_EMAILS on the JobFiller API) can add and remove them; every
-- admin sees the admin dashboard and uses JobFiller AI without the monthly allowance. Service role only.
create table if not exists public.admins (
  email text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  added_by text not null,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;   -- no policies: only the API (service role) reads or writes it
