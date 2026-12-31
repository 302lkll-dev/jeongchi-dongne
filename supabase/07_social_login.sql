-- ============================================================
-- 정치동네 DB ⑦ 구글 로그인: 첫 로그인 때 약관 동의, 계정 연결 보호
-- ============================================================
-- 소셜 로그인 회원이 처음 들어왔을 때 약관에 동의하고 닉네임을 정함
create or replace function public.agree_terms(p_nickname text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.members set nickname = btrim(p_nickname), agreed_at = coalesce(agreed_at, now()) where user_id = auth.uid();
  if not found then raise exception 'no member'; end if;
end $$;
revoke all on function public.agree_terms(text) from public, anon;
grant execute on function public.agree_terms(text) to authenticated;

-- 이메일 가입은 본인 확인을 하지 않으므로, 누군가 남의 이메일로 먼저 가입해 둘 수 있음.
-- 진짜 주인이 구글로 로그인해 같은 계정에 연결되면, 그 전의 비밀번호와 로그인을 모두 무효로 함.
create or replace function public.protect_linked_account()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.provider in ('email', 'phone') then return new; end if;
  if exists (select 1 from public.admins where user_id = new.user_id) then return new; end if;
  if exists (select 1 from auth.identities where user_id = new.user_id and provider = 'email') then
    delete from auth.identities where user_id = new.user_id and provider = 'email';
    update auth.users set encrypted_password = null where id = new.user_id;
    delete from auth.sessions where user_id = new.user_id;
    -- 먼저 가입한 사람이 적어 둔 내용도 남기지 않음
    delete from public.profiles where user_id = new.user_id;
    update public.members set nickname = '회원', sido = '', sigungu = '', agreed_at = null where user_id = new.user_id;
  end if;
  return new;
end $$;
revoke all on function public.protect_linked_account() from public, anon, authenticated;
drop trigger if exists on_identity_linked on auth.identities;
create trigger on_identity_linked after insert on auth.identities for each row execute function public.protect_linked_account();
notify pgrst, 'reload schema';
