-- ============================================================
-- 정치동네 DB ⑥ 대량 가입 막기 (supabase/functions/signup 이 사용)
-- 한 곳에서 1시간 30명, 전체 1시간 300명까지
-- ============================================================
create table if not exists public.signup_attempts (
  ip_hash text not null,
  at timestamptz not null default now()
);
create index if not exists signup_attempts_at on public.signup_attempts (at);
alter table public.signup_attempts enable row level security;
revoke all on public.signup_attempts from anon, authenticated;

create or replace function public.signup_allowed(p_ip text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('signup'));
  delete from public.signup_attempts where at < now() - interval '1 day';
  if (select count(*) from public.signup_attempts where at > now() - interval '1 hour') >= 300
    or (select count(*) from public.signup_attempts where ip_hash = p_ip and at > now() - interval '1 hour') >= 30
  then return false; end if;
  insert into public.signup_attempts (ip_hash) values (p_ip);
  return true;
end $$;
revoke all on function public.signup_allowed(text) from public, anon, authenticated;
grant execute on function public.signup_allowed(text) to service_role;
notify pgrst, 'reload schema';
