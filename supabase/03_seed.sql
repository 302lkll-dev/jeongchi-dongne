-- ============================================================
-- 정치동네 DB ③ 처음 내용 (화면에 있던 글)
-- 비어 있는 테이블에만 들어가므로 다시 실행해도 중복되지 않음
-- ============================================================
insert into public.lectures (title, category, summary, price_text, instructor_text, status_text, sort_order, is_published)
select * from (values
  ('우리 동네 정치 첫걸음', '정치 입문', '지역 정치와 지방자치의 기본을 알아보는 무료 특강을 준비하고 있어요.', '무료', '강사 섭외 중', '구성 예시', 1, true),
  ('AI로 자료 조사와 연설문 쓰기', 'AI 활용', '자료 조사부터 연설문 초안 작성까지 살펴보는 강의 구성 예시입니다.', '수강료 미정', '강사 섭외 중', '구성 예시', 2, true),
  ('활동 전 알아보는 선거법 기초', '선거법 기초', '정치 활동을 시작하기 전 살펴볼 내용을 준비하고 있어요.', '수강료 미정', '강사 섭외 중', '구성 예시', 3, true)
) v where not exists (select 1 from public.lectures);

insert into public.issues (kind, sido, sigungu, title, summary, source_name, source_date, is_published)
select '공개 민원', '서울특별시', '서초구', '횡단보도 포장과 보행 안전에 관한 민원',
  '횡단보도 주변의 도로 포장 상태와 보행 안전 개선을 요청한 사례입니다.', '국민신문고', date '2026-12-18', true
where not exists (select 1 from public.issues);

insert into public.youth_notices (sido, sigungu, category, title, summary, apply_end, is_published)
select '충청남도', '아산시', '복지', '2026 아산 청년내일카드',
  '아산 기업의 신규 채용 청년을 위한 복지 지원. 거주·재직·소득 등 요건을 확인해 주세요.', date '2026-12-31', true
where not exists (select 1 from public.youth_notices);

insert into public.print_items (name, summary, sort_order, is_published)
select * from (values
  ('명함', '나와 활동을 소개하는 명함을 준비해요.', 1, true),
  ('포스터', '행사와 소식을 알리는 포스터를 준비해요.', 2, true),
  ('현수막', '모임과 활동 현장에 필요한 현수막을 준비해요.', 3, true)
) v where not exists (select 1 from public.print_items);
