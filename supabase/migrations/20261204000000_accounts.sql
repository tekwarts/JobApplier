-- JobFiller accounts: Google sign-in (Supabase Auth), plan and AI allowance, synced settings and résumé backups.
-- Every table is readable only by its owner. Plans and credits change only through the edge functions (service role).

create table public.accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  ai_used integer not null default 0,              -- hosted AI requests used in the current period
  period_start timestamptz not null default date_trunc('month', now()),
  stripe_customer_id text unique,
  stripe_subscription_id text,
  plan_renews_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.accounts enable row level security;
create policy "owner reads account" on public.accounts for select using (auth.uid() = user_id);

-- A new Google sign-in gets a free account row.
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.accounts (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Synced extension data: one row per chrome.storage key (profiles, answers, preferences, applications…).
-- Passwords and API keys are never synced; the extension leaves them out.
create table public.sync_items (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  key text not null check (key ~ '^[A-Za-z]{1,40}$'),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.sync_items enable row level security;
create policy "owner reads sync" on public.sync_items for select using (auth.uid() = user_id);
create policy "owner writes sync" on public.sync_items for insert with check (auth.uid() = user_id);
create policy "owner updates sync" on public.sync_items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "owner deletes sync" on public.sync_items for delete using (auth.uid() = user_id);

-- Hosted AI calls, for the account page and for cost tracking. Questions and answers are not stored here.
create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  task text not null,
  model text not null,
  input_tokens integer not null default 0,
  cached_tokens integer not null default 0,
  output_tokens integer not null default 0
);
alter table public.ai_usage enable row level security;
create policy "owner reads usage" on public.ai_usage for select using (auth.uid() = user_id);
create index ai_usage_user_at on public.ai_usage (user_id, at desc);

-- Takes `cost` requests from the allowance, starting a new period each calendar month. Returns false when over the limit.
-- Called only by the ai edge function with the service role.
create function public.use_ai(uid uuid, cost integer, free_limit integer, pro_limit integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a public.accounts;
begin
  insert into public.accounts (user_id) values (uid) on conflict do nothing;
  select * into a from public.accounts where user_id = uid for update;
  if a.period_start < date_trunc('month', now()) then
    update public.accounts set ai_used = 0, period_start = date_trunc('month', now()) where user_id = uid;
    a.ai_used := 0;
  end if;
  if a.ai_used + cost > (case when a.plan = 'pro' then pro_limit else free_limit end) then return false; end if;
  update public.accounts set ai_used = ai_used + cost where user_id = uid;
  return true;
end $$;
revoke all on function public.use_ai from public, anon, authenticated;

-- Résumé backups: private bucket, each user's files under a folder named by their user id.
insert into storage.buckets (id, name, public, file_size_limit) values ('resumes', 'resumes', false, 12582912) on conflict do nothing;
create policy "owner reads resumes" on storage.objects for select using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner adds resumes" on storage.objects for insert with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner updates resumes" on storage.objects for update using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner deletes resumes" on storage.objects for delete using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
