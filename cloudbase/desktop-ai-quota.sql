begin;

create table if not exists public.elsewise_desktop_ai_usage (
  quota_date date primary key,
  calls_used integer not null check (calls_used > 0)
);

alter table public.elsewise_desktop_ai_usage enable row level security;
revoke all on table public.elsewise_desktop_ai_usage from public, anon, authenticated;
grant select, insert, update on table public.elsewise_desktop_ai_usage to service_role;

create or replace function public.elsewise_claim_desktop_ai_call(p_daily_limit integer)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  with claim as (
    insert into public.elsewise_desktop_ai_usage as usage (quota_date, calls_used)
    select (statement_timestamp() at time zone 'Asia/Shanghai')::date, 1
    where p_daily_limit > 0
    on conflict (quota_date) do update
      set calls_used = usage.calls_used + 1
      where usage.calls_used < p_daily_limit
    returning calls_used
  )
  select exists (select 1 from claim);
$$;

revoke execute on function public.elsewise_claim_desktop_ai_call(integer) from public, anon, authenticated;
grant execute on function public.elsewise_claim_desktop_ai_call(integer) to service_role;

notify pgrst, 'reload schema';

commit;
