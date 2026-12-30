# 정치동네

HTML·CSS·JS 사이트입니다. Render에서 열리고, 글과 영상은 Supabase에 저장됩니다.

순서: **Supabase → GitHub → Render**

## 1. Supabase (글, 영상, 관리자)

> `jeongchi-dongne` 프로젝트를 만들고 1, 2, 5번은 끝냈습니다. 3, 4, 6번만 하면 됩니다.

1. supabase.com 에서 프로젝트를 만듭니다.
2. **SQL Editor** 에서 `supabase/01_schema.sql` 전체를 붙여넣고 Run.
3. **Authentication > Users > Add user** 에서 관리자 계정을 만듭니다.
   - Email: 본인 소유 이메일 (사이트 코드에 공개되므로 공개돼도 되는 주소)
   - Password: **이것이 관리자 키입니다.** 12자 이상, 다른 곳에서 안 쓰는 값으로
   - Auto Confirm User 체크
4. `supabase/02_admin.sql` 에서 이메일 한 줄을 바꿔 Run.
5. `supabase/03_seed.sql` Run (처음 글 넣기).
6. **Authentication > Sign In / Providers** 에서 새 회원가입 허용을 끕니다.

## 2. GitHub와 Render (사이트 주소)

1. GitHub에 새 저장소를 만들고 압축을 푼 **안의 파일들**을 올립니다. `render.yaml`이 맨 위에 있어야 합니다.
2. Render에서 **New > Blueprint** 를 누르고 그 저장소를 연결합니다.
3. Render가 `ADMIN_EMAIL`을 물으면 1-3에서 만든 이메일을 넣습니다. Supabase 주소와 Publishable key는 `render.yaml`에 이미 있습니다.
4. 배포가 끝나면 Render가 주는 `onrender.com` 주소로 열립니다. 이후 GitHub에 올릴 때마다 자동으로 다시 배포됩니다.

값을 바꾸려면 Render의 **Environment** 에서 고친 뒤 다시 배포합니다. 카카오톡 상담은 `KAKAO_URL` 을 추가하면 켜집니다.

> `secret` / `service_role` 키와 관리자 키는 GitHub에도 Render에도 넣지 마세요. 비밀 키를 넣으면 배포가 멈추도록 해두었습니다.

## 3. 글과 강의 올리기

`관리자` 버튼 → 관리자 키 입력 → 종류 선택 → 쓰기. 탭을 닫으면 자동으로 로그아웃됩니다.

- 강의 영상: 파일 업로드 또는 유튜브 링크
- 파일 한도: Supabase 무료 요금제 50MB. 긴 강의는 유튜브 "일부 공개" 링크를 권장
- Pro로 올리면 Storage 설정에서 한도를 올리고 Render의 `MAX_VIDEO_MB`도 변경
- 관리자 키 변경: Supabase의 Authentication > Users 에서 비밀번호 변경

## 파일 구성

| 파일 | 역할 |
|---|---|
| `supabase/01_schema.sql` | 테이블, 권한, 영상 저장소 |
| `supabase/02_admin.sql` | 관리자 지정 |
| `supabase/03_seed.sql` | 처음 글 |
| `render.yaml` | Render 배포 설정, 보안 헤더 |
| `build.js` | 환경 변수를 넣어 배포 파일(`dist`) 만들기 |
| `public/js/admin.js` | 관리자 키, 글쓰기·수정·삭제 |
| `public/js/upload.js` | 강의 영상 업로드 |
| `public/js/common.js` | 메뉴, 데이터 읽기 |
| `public/js/regions-data.js` | 시·도, 시·군·구 지도 |
| `public/vendor/` | Supabase, tus 라이브러리 |

## 알아둘 점

- 공개한 강의 영상은 누구나 볼 수 있습니다. **유료 강의는 회원·결제 기능을 붙인 뒤 올리세요.**
- 이용약관, 개인정보처리방침, 환불 규정은 초안입니다.
- 지도 경계: 통계청 SGIS(공공누리 제1유형), vuski/admdongkor 가공(CC BY 4.0). `public/map.html`의 출처 표시는 지우지 마세요.
