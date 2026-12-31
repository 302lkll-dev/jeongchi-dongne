-- ============================================================
-- 정치동네 DB ⑤ 비회원에게 영상 주소 숨기기
-- 04 까지 실행하고 새 사이트가 배포된 뒤 실행
-- ============================================================
revoke select on public.lectures from anon;
grant select (id, title, category, summary, body, price_text, instructor_text, status_text,
  video_type, members_only, sort_order, is_published, created_at, updated_at) on public.lectures to anon;
notify pgrst, 'reload schema';
