-- Admin page support. Daily totals for question classification (no question text is ever stored), bumped by the
-- JobFiller API with the service role; readable only through the API's admin endpoints.
create table if not exists public.classify_daily (
  day date primary key,
  requests integer not null default 0,     -- /v1/classify calls
  questions integer not null default 0,    -- questions in them
  overrides integer not null default 0,    -- questions where the embeddings changed the rules' intent
  chars bigint not null default 0          -- characters embedded (Vertex bills by character)
);
alter table public.classify_daily enable row level security;   -- no policies: service role only

create or replace function public.bump_classify(q integer, o integer, c integer) returns void
language sql security definer set search_path = '' as $$
  insert into public.classify_daily (day, requests, questions, overrides, chars) values (current_date, 1, q, o, c)
  on conflict (day) do update set requests = classify_daily.requests + 1, questions = classify_daily.questions + q,
    overrides = classify_daily.overrides + o, chars = classify_daily.chars + c;
$$;
revoke all on function public.bump_classify from public, anon, authenticated;

create index if not exists ai_usage_at on public.ai_usage (at desc);
