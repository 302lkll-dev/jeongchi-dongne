-- ============================================================
-- 정치동네 DB ② 관리자 지정
-- 먼저 Authentication > Users > Add user 에서 관리자 계정을 만든 뒤 실행
--   Email    : 아래에 적을 이메일 (Render 환경 변수 ADMIN_EMAIL 과 똑같이)
--   Password : 이것이 "관리자 키"
--   Auto Confirm User 체크
-- ============================================================
do $$
declare
  admin_email text := '여기에-관리자-이메일';   -- ← 이 줄만 바꾸세요
  uid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(trim(admin_email));
  if uid is null then
    raise exception '% 계정이 없습니다. Authentication > Users 에서 먼저 만들어 주세요.', admin_email;
  end if;
  insert into public.admins (user_id) values (uid) on conflict do nothing;
end $$;
