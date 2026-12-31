-- ============================================================
-- 정치동네 DB ④ 회원: 가입 정보, 회원 전용 강의, 프로필 직접 신청
-- 01_schema.sql 을 다시 실행했다면 이 파일도 이어서 다시 실행하세요.
-- ============================================================

-- 회원 정보 ---------------------------------------------------
create table if not exists public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 20),
  sido text not null default '' check (char_length(sido) <= 30),
  sigungu text not null default '' check (char_length(sigungu) <= 30),
  agreed_at timestamptz,          -- 약관·개인정보 동의 시각
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.members enable row level security;
revoke all on public.members from anon, authenticated;
grant select on public.members to authenticated;
grant update (nickname, sido, sigungu) on public.members to authenticated;
drop policy if exists "own or admin read" on public.members;
create policy "own or admin read" on public.members for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "own update" on public.members;
create policy "own update" on public.members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop trigger if exists touch on public.members;
create trigger touch before update on public.members for each row execute function public.touch_updated_at();

-- 가입하면 회원 정보를 자동으로 만듦
create or replace function public.handle_new_member()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.members (user_id, nickname, agreed_at) values (
    new.id,
    coalesce(nullif(left(btrim(new.raw_user_meta_data ->> 'nickname'), 20), ''), '회원'),
    case when new.raw_user_meta_data ->> 'agreed' = 'true' then now() end
  ) on conflict (user_id) do nothing;
  return new;
end $$;
revoke all on function public.handle_new_member() from public, anon, authenticated;
drop trigger if exists on_member_created on auth.users;
create trigger on_member_created after insert on auth.users for each row execute function public.handle_new_member();
insert into public.members (user_id, nickname) select id, '회원' from auth.users on conflict do nothing;

-- 회원 탈퇴 (본인 계정만, 관리자 계정은 막음)
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if public.is_admin() then raise exception 'admin account'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 회원 전용 강의 ----------------------------------------------
alter table public.lectures add column if not exists members_only boolean not null default true;

-- 영상 위치는 볼 자격이 있을 때만 알려줌
create or replace function public.lecture_video(p_id uuid)
returns table (video_type text, video_path text, video_url text)
language sql stable security definer set search_path = ''
as $$
  select l.video_type, l.video_path, l.video_url from public.lectures l
  where l.id = p_id
    and (public.is_admin() or (l.is_published and (not l.members_only or auth.uid() is not null)))
$$;
create or replace function public.can_watch(p_path text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.lectures l
    where l.video_type = 'file' and l.video_path = p_path and l.is_published
      and (not l.members_only or auth.uid() is not null))
$$;
revoke all on function public.lecture_video(uuid), public.can_watch(text) from public;
grant execute on function public.lecture_video(uuid), public.can_watch(text) to anon, authenticated;

drop policy if exists "lecture video read" on storage.objects;
create policy "lecture video read" on storage.objects for select to anon, authenticated
using (bucket_id = 'lecture-videos' and ((select public.is_admin()) or public.can_watch(name)));

-- 지도 프로필: 회원이 신청하고 관리자가 확인한 뒤 공개 --------
alter table public.profiles add column if not exists user_id uuid unique references auth.users(id) on delete cascade;
alter table public.profiles drop constraint if exists profiles_length;
alter table public.profiles add constraint profiles_length
  check (char_length(btrim(name)) between 1 and 40 and char_length(role) <= 60 and char_length(bio) <= 1000 and char_length(coalesce(link_url, '')) <= 500);

drop policy if exists "own read" on public.profiles;
create policy "own read" on public.profiles for select to authenticated using (user_id = (select auth.uid()));
-- 회원이 쓰거나 고치면 항상 비공개(검토 대기)로만 저장됨
drop policy if exists "own insert" on public.profiles;
create policy "own insert" on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()) and not is_published and consented);
drop policy if exists "own update" on public.profiles;
create policy "own update" on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and not is_published and consented);
drop policy if exists "own delete" on public.profiles;
create policy "own delete" on public.profiles for delete to authenticated using (user_id = (select auth.uid()));

notify pgrst, 'reload schema';
