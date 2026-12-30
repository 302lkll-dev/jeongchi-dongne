-- ============================================================
-- 정치동네 DB ① 테이블 · 권한 · 영상 저장소
-- Supabase > SQL Editor 에 전체를 붙여넣고 Run (여러 번 실행해도 안전)
-- ============================================================

-- 관리자 명단 -------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- 정책을 만들지 않으므로 브라우저에서는 누구도 읽거나 바꿀 수 없음
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins a where a.user_id = auth.uid()) $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 온라인 강의 -------------------------------------------------
create table if not exists public.lectures (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  category text not null check (category in ('정치 입문', 'AI 활용', '선거법 기초')),
  summary text not null default '',
  body text not null default '',
  price_text text not null default '수강료 미정',
  instructor_text text not null default '강사 섭외 중',
  status_text text not null default '준비 중',
  video_type text not null default 'none' check (video_type in ('none', 'file', 'youtube')),
  video_path text,   -- video_type = 'file' 일 때 저장소 안의 파일 이름
  video_url text,    -- video_type = 'youtube' 일 때 유튜브 주소
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 강사 --------------------------------------------------------
create table if not exists public.instructors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null default '',
  bio text not null default '',
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 지역 현안 ---------------------------------------------------
create table if not exists public.issues (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('공개 민원', '지역 소식')),
  sido text not null,
  sigungu text not null default '',
  title text not null check (char_length(title) between 1 and 200),
  summary text not null default '',
  source_name text not null default '',
  source_date date,
  source_url text check (source_url is null or source_url ~* '^https?://'),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 청년 지원 ---------------------------------------------------
create table if not exists public.youth_notices (
  id uuid primary key default gen_random_uuid(),
  sido text not null,
  sigungu text not null default '',
  category text not null default '',
  title text not null check (char_length(title) between 1 and 200),
  summary text not null default '',
  apply_start date,
  apply_end date,
  source_url text check (source_url is null or source_url ~* '^https?://'),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 지도 공개 프로필 (본인 동의가 없으면 공개 자체가 안 됨) -----
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  sido text not null,
  sigungu text not null default '',
  name text not null,
  role text not null default '',
  bio text not null default '',
  link_url text check (link_url is null or link_url ~* '^https?://'),
  consented boolean not null default false,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_need_consent check (not is_published or consented)
);

-- 활동 지원 인쇄물 --------------------------------------------
create table if not exists public.print_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  summary text not null default '',
  sort_order int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 공통: 수정 시각 + 권한 --------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['lectures','instructors','issues','youth_notices','profiles','print_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);

    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);

    execute format('drop policy if exists "read published" on public.%I', t);
    execute format('create policy "read published" on public.%I for select to anon, authenticated using (is_published or (select public.is_admin()))', t);
    execute format('drop policy if exists "admin insert" on public.%I', t);
    execute format('create policy "admin insert" on public.%I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format('drop policy if exists "admin update" on public.%I', t);
    execute format('create policy "admin update" on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('drop policy if exists "admin delete" on public.%I', t);
    execute format('create policy "admin delete" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;
end $$;

-- 강의 영상 저장소 (비공개 버킷: 공개된 강의의 영상만 재생 가능) ---
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('lecture-videos', 'lecture-videos', false, array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update set public = false, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "lecture video read" on storage.objects;
create policy "lecture video read" on storage.objects for select to anon, authenticated
using (
  bucket_id = 'lecture-videos' and (
    (select public.is_admin())
    or exists (
      select 1 from public.lectures l
      where l.video_type = 'file' and l.video_path = storage.objects.name and l.is_published
    )
  )
);
drop policy if exists "lecture video insert" on storage.objects;
create policy "lecture video insert" on storage.objects for insert to authenticated
with check (bucket_id = 'lecture-videos' and (select public.is_admin()));
drop policy if exists "lecture video update" on storage.objects;
create policy "lecture video update" on storage.objects for update to authenticated
using (bucket_id = 'lecture-videos' and (select public.is_admin()))
with check (bucket_id = 'lecture-videos' and (select public.is_admin()));
drop policy if exists "lecture video delete" on storage.objects;
create policy "lecture video delete" on storage.objects for delete to authenticated
using (bucket_id = 'lecture-videos' and (select public.is_admin()));

-- API가 새 테이블을 바로 인식하도록 갱신
notify pgrst, 'reload schema';
