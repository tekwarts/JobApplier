-- Plans v3: Free (2 profiles, 50 JobFiller AI responses a month) and Premium ($5.99 a month: unlimited profiles,
-- 2,000 responses a month). Autofill and submission are free for everyone. JobFiller AI is counted per response: one
-- request it answers (a batch of questions on a page, or one résumé read). Every plan counts by calendar month.
-- The Sprint Pass is no longer sold; a pass still running counts as Premium until it ends.

comment on column public.accounts.ai_used is 'JobFiller AI responses in the current calendar month';

create or replace function public.plan_now(uid uuid) returns table (plan text, period timestamptz)
language plpgsql security definer set search_path = '' as $$
declare a public.accounts; p text; start timestamptz := date_trunc('month', now());
begin
  select * into a from public.accounts where user_id = uid;
  p := a.plan;
  if p = 'pass' then
    if a.pass_ends_at is not null and a.pass_ends_at > now() then p := 'pro';
    else p := 'free'; update public.accounts set plan = 'free', pass_ends_at = null where user_id = uid; end if;
  end if;
  if a.period_start < start then update public.accounts set ai_used = 0, cv_used = 0, period_start = start where user_id = uid; end if;
  return query select p, start;
end $$;
revoke all on function public.plan_now from public, anon, authenticated;

-- Takes one JobFiller AI response. Returns 'ok' or 'limit' (this month's allowance is used up). Service role only.
create or replace function public.use_ai_response(uid uuid, free_limit integer, premium_limit integer)
returns text language plpgsql security definer set search_path = '' as $$
declare p text; used integer;
begin
  insert into public.accounts (user_id) values (uid) on conflict do nothing;
  perform 1 from public.accounts where user_id = uid for update;
  select n.plan into p from public.plan_now(uid) n;
  select ai_used into used from public.accounts where user_id = uid;
  if used >= (case when p = 'pro' then premium_limit else free_limit end) then return 'limit'; end if;
  update public.accounts set ai_used = ai_used + 1 where user_id = uid;
  return 'ok';
end $$;
revoke all on function public.use_ai_response from public, anon, authenticated;

-- Gives back a response that failed upstream, so a failed AI call never costs the user anything.
create or replace function public.refund_ai_response(uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.accounts set ai_used = greatest(0, ai_used - 1) where user_id = uid;
end $$;
revoke all on function public.refund_ai_response from public, anon, authenticated;

drop function if exists public.use_ai_app(uuid, text, text, integer, integer, integer, integer, integer);
drop function if exists public.refund_ai_app(uuid, text, text);
