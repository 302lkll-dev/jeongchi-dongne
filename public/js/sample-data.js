// Supabase를 연결하기 전 화면 확인용. 연결하면 쓰이지 않습니다. (03_seed.sql 과 같은 내용)
window.SAMPLE = {
  lectures: [
    { id: 's1', title: '우리 동네 정치 첫걸음', category: '정치 입문', summary: '지역 정치와 지방자치의 기본을 알아보는 무료 특강을 준비하고 있어요.', body: '', price_text: '무료', instructor_text: '강사 섭외 중', status_text: '구성 예시', video_type: 'none' },
    { id: 's2', title: 'AI로 자료 조사와 연설문 쓰기', category: 'AI 활용', summary: '자료 조사부터 연설문 초안 작성까지 살펴보는 강의 구성 예시입니다.', body: '', price_text: '수강료 미정', instructor_text: '강사 섭외 중', status_text: '구성 예시', video_type: 'none' },
    { id: 's3', title: '활동 전 알아보는 선거법 기초', category: '선거법 기초', summary: '정치 활동을 시작하기 전 살펴볼 내용을 준비하고 있어요.', body: '', price_text: '수강료 미정', instructor_text: '강사 섭외 중', status_text: '구성 예시', video_type: 'none' }
  ],
  instructors: [],
  issues: [
    { id: 'i1', kind: '공개 민원', sido: '서울특별시', sigungu: '서초구', title: '횡단보도 포장과 보행 안전에 관한 민원', summary: '횡단보도 주변의 도로 포장 상태와 보행 안전 개선을 요청한 사례입니다.', source_name: '국민신문고', source_date: '2026-12-18', source_url: null }
  ],
  youth_notices: [
    { id: 'y1', sido: '충청남도', sigungu: '아산시', category: '복지', title: '2026 아산 청년내일카드', summary: '아산 기업의 신규 채용 청년을 위한 복지 지원. 거주·재직·소득 등 요건을 확인해 주세요.', apply_start: null, apply_end: '2026-12-31', source_url: null }
  ],
  profiles: [],
  print_items: [
    { id: 'p1', name: '명함', summary: '나와 활동을 소개하는 명함을 준비해요.' },
    { id: 'p2', name: '포스터', summary: '행사와 소식을 알리는 포스터를 준비해요.' },
    { id: 'p3', name: '현수막', summary: '모임과 활동 현장에 필요한 현수막을 준비해요.' }
  ]
};
