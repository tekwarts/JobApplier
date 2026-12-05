-- Plans v2: Free, Pro (monthly or yearly) and the Sprint Pass (30 days, one payment, never renews).
-- JobFiller AI is counted per application, not per request: every question on one application (all of a Workday
-- flow's steps) counts once. Résumé reads by JobFiller AI are a paid-plan feature with a fair-use cap.

alter table public.accounts drop constraint if exists accounts_plan_check;
alter table public.accounts add constraint accounts_plan_check check (plan in ('free', 'pro', 'pass'));
alter table public.accounts add column if not exists pass_ends_at timestamptz;      -- Sprint Pass: when it ends
alter table public.accounts add column if not exists plan_interval text;            -- Pro: 'month' or 'year'
alter table public.accounts add column if not exists cv_used integer not null default 0;
comment on column public.accounts.ai_used is 'Applications answered with JobFiller AI in the current period';

-- One row per application answered with JobFiller AI in a period. app_key is a hash of the page address made by the
-- extension; the address itself never reaches the server.
create table if not exists public.ai_apps (
  user_id uuid not null references auth.users (id) on delete cascade,
  period_start timestamptz not null,
  app_key text not null check (app_key ~ '^[0-9a-f]{32}$'),
  requests integer not null default 0,
  first_at timestamptz not null default now(),
  primary key (user_id, period_start, app_key)
);
alter table public.ai_apps enable row level security;
create policy "owner reads ai apps" on public.ai_apps for select using (auth.uid() = user_id);

-- The account's plan right now (a Sprint Pass past its end is free) and the start of its counting period: the
-- calendar month, or the pass's own 30 days. Rolls the period over, clearing the counters. Row must be locked.
create or replace function public.plan_now(uid uuid) returns table (plan text, period timestamptz)
language plpgsql security definer set search_path = '' as $$
declare a public.accounts; p text; start timestamptz;
begin
  select * into a from public.accounts where user_id = uid;
  p := a.plan;
  if p = 'pass' and (a.pass_ends_at is null or a.pass_ends_at <= now()) then
    p := 'free';
    update public.accounts set plan = 'free', pass_ends_at = null, ai_used = 0, cv_used = 0, period_start = date_trunc('month', now()) where user_id = uid;
    a.period_start := date_trunc('month', now());
  end if;
  if p = 'pass' then start := a.period_start;
  else
    start := date_trunc('month', now());
    if a.period_start < start then update public.accounts set ai_used = 0, cv_used = 0, period_start = start where user_id = uid; end if;
  end if;
  return query select p, start;
end $$;
revoke all on function public.plan_now from public, anon, authenticated;

-- Takes one JobFiller AI request. task 'answers' counts the application `app` once per period (later requests for it are
-- free, up to per_app, so an application is never cut off halfway); task 'cv' needs a paid plan and counts against
-- cv_limit. Returns 'ok', 'limit' (allowance used up) or 'plan' (not on this plan). Service role only.
create or replace function public.use_ai_app(uid uuid, task text, app text, free_apps integer, pro_apps integer, pass_apps integer, cv_limit integer, per_app integer)
returns text language plpgsql security definer set search_path = '' as $$
declare a public.accounts; p text; start timestamptz; seen public.ai_apps; lim integer;
begin
  insert into public.accounts (user_id) values (uid) on conflict do nothing;
  perform 1 from public.accounts where user_id = uid for update;
  select n.plan, n.period into p, start from public.plan_now(uid) n;
  select * into a from public.accounts where user_id = uid;
  if task = 'cv' then
    if p = 'free' then return 'plan'; end if;
    if a.cv_used >= cv_limit then return 'limit'; end if;
    update public.accounts set cv_used = cv_used + 1 where user_id = uid;
    return 'ok';
  end if;
  if app is null or app !~ '^[0-9a-f]{32}$' then app := md5(random()::text); end if;  -- unknown page: counts as its own
  select * into seen from public.ai_apps where user_id = uid and period_start = start and app_key = app;
  if found then
    if seen.requests >= per_app then return 'limit'; end if;
    update public.ai_apps set requests = requests + 1 where user_id = uid and period_start = start and app_key = app;
    return 'ok';
  end if;
  lim := case p when 'pro' then pro_apps when 'pass' then pass_apps else free_apps end;
  if a.ai_used >= lim then return 'limit'; end if;
  insert into public.ai_apps (user_id, period_start, app_key, requests) values (uid, start, app, 1);
  update public.accounts set ai_used = ai_used + 1 where user_id = uid;
  return 'ok';
end $$;
revoke all on function public.use_ai_app from public, anon, authenticated;

-- Gives back a request that failed upstream, so a failed AI call never costs the user anything.
create or replace function public.refund_ai_app(uid uuid, task text, app text) returns void
language plpgsql security definer set search_path = '' as $$
declare start timestamptz; left_ integer;
begin
  perform 1 from public.accounts where user_id = uid for update;
  select n.period into start from public.plan_now(uid) n;
  if task = 'cv' then update public.accounts set cv_used = greatest(0, cv_used - 1) where user_id = uid; return; end if;
  update public.ai_apps set requests = requests - 1 where user_id = uid and period_start = start and app_key = app returning requests into left_;
  if left_ is not null and left_ <= 0 then
    delete from public.ai_apps where user_id = uid and period_start = start and app_key = app;
    update public.accounts set ai_used = greatest(0, ai_used - 1) where user_id = uid;
  end if;
end $$;
revoke all on function public.refund_ai_app from public, anon, authenticated;

-- Sprint Pass bought: 30 more days from now, or from the end of a pass still running. Starts a fresh allowance.
create or replace function public.grant_pass(customer text, days integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.accounts set
    plan = case when plan = 'pro' then 'pro' else 'pass' end,
    pass_ends_at = greatest(coalesce(pass_ends_at, now()), now()) + make_interval(days => days),
    period_start = case when plan = 'pass' and pass_ends_at > now() then period_start else now() end,
    ai_used = case when plan = 'pass' and pass_ends_at > now() then ai_used else 0 end,
    cv_used = case when plan = 'pass' and pass_ends_at > now() then cv_used else 0 end
  where stripe_customer_id = customer;
end $$;
revoke all on function public.grant_pass from public, anon, authenticated;

drop function if exists public.use_ai(uuid, integer, integer, integer);
