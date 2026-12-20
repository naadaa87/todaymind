# 오늘마음 (todaymind)

퇴근 후 90분, 마음이 쉬는 자리.
마음챙김·명상·쉼 클래스를 찾고 예약하고, 마음 날씨·호흡·소리 풍경으로 매일 조금씩 쉬어 가는 플랫폼입니다.

- 사이트: https://todaymind.pages.dev
- 관리자: https://todaymind.pages.dev/admin/
- 운영: 주식회사 블랭크

## 주요 기능

| 영역 | 내용 |
|---|---|
| 클래스·예약 | 원데이·4주 프로그램·오픈 나이트·모임·온라인·리트릿. 날짜·지역·분야 필터, 회차별 잔여석, 예약 신청, 오픈 알림 |
| 오늘의 쉼 | 마음 날씨 기록(연속 기록), 호흡 타이머(길게 내쉬기·박스·4-7-8), 소리 풍경 믹서, 마음 카드 50장 |
| 쉼 유형 테스트 | 12문항, 6가지 유형, 유형별 공유 페이지와 공유 이미지 |
| 챌린지 | 7일 폰 내려놓기 등 6종, 매일 인증, 완주 보상 |
| 커뮤니티 | 쉼터·오늘의 한 줄·클래스 후기·쉼 노하우·함께해요·궁금해요·공지, 댓글, 토닥(공감), 신고 |
| 게임 요소 | 마음씨(점수), 7단계 등급(씨앗→숲), 뱃지 37종, 오늘의 미션, 주간·월간·전체 랭킹 5종, 친구 초대 |
| 회원 | 이메일 가입, 구글 로그인, 카카오 로그인, 마이페이지, 알림, 탈퇴 |
| 관리자 | 대시보드, KPI 9종(목표·방문·페이지·유입·회원·예약·참여·커뮤니티·사전), 예약·클래스·회원·게시판·신고·문의·챌린지 관리, 로그인 연동 설정 |

힘든 마음을 표현한 글에는 자살예방상담전화 109, 정신건강위기상담 1577-0199 안내가 자동으로 보이고, 관리자 화면의 '신고·확인 필요'에 모입니다.

## 구조

```
public/          사이트에 그대로 올라가는 파일 (HTML·CSS·JS·이미지)
  admin/         관리자 화면
  assets/
functions/api/   Cloudflare Pages Functions (API)
server/          API 공용 코드 (DB 스키마, 인증, 마음씨·뱃지 규칙)
tools/           페이지 생성 스크립트 (tools/pages 의 본문 → public/*.html)
wrangler.toml    Cloudflare 설정 (D1 연결)
```

데이터베이스 표는 첫 요청 때 자동으로 만들어지고, 기본 클래스·챌린지·공지가 함께 들어갑니다. 따로 SQL을 실행할 필요가 없어요.

## Cloudflare 설정

1. **D1 데이터베이스**: Workers & Pages → D1 → `todaymind-db` (이미 만들어 두었고, `wrangler.toml`에 ID가 들어 있어요)
2. **Pages 프로젝트**: GitHub 저장소 연결, 빌드 명령 없음, 출력 디렉터리 `public`
3. **관리자 비밀번호**: Pages 프로젝트 → 설정 → 변수 및 비밀 → `ADMIN_PASSWORD` 를 **비밀(Secret)** 로 추가 → 다시 배포
4. **구글·카카오 로그인**: 관리자 화면 → 설정 → 로그인 연동에 안내된 순서대로 키를 만들어 붙여 넣으면 바로 켜져요.
   Cloudflare 변수로 넣고 싶다면 `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `KAKAO_REST_KEY`, `KAKAO_CLIENT_SECRET` 를 쓰면 됩니다(변수가 관리자 화면 값보다 먼저 쓰여요).

리디렉션 주소
- 구글: `https://todaymind.pages.dev/api/auth/google/callback`
- 카카오: `https://todaymind.pages.dev/api/auth/kakao/callback`

## 운영 팁

- 관리자 화면 → 설정 → 데이터·내 방문 제외 에서 운영자 기기의 방문을 KPI에서 빼 두세요.
- 인스타그램·카카오 채널에 올리는 링크는 관리자 화면 → 유입 경로 → 캠페인 링크 만들기로 만들면 어떤 게시물에서 들어왔는지 보여요.
- 회원 관리에서 권한을 '관리자'로 바꾼 회원은 관리자 비밀번호 없이 관리자 화면에 들어올 수 있어요.

## 고치는 방법

화면 문구는 `tools/pages/*.html`, 디자인은 `public/assets/css/app.css`, 동작은 `public/assets/js/*.js` 에 있습니다.
`tools/pages` 를 고친 뒤에는 `python3 tools/build.py` 로 HTML을 다시 만들어 함께 올려 주세요. GitHub에 올리면 Cloudflare가 자동으로 다시 배포합니다.

로컬에서 확인할 때는 `.dev.vars` 파일에 `ADMIN_PASSWORD=원하는값` 을 적고 `npx wrangler pages dev` 를 실행합니다.

## 검색 노출 (SEO·GEO·AEO)
- 대표 주소: https://todaymind.life — `todaymind.pages.dev`, `www` 주소는 대표 주소가 연결되면 자동으로 301 이동 (`functions/_middleware.js`)
- 콘텐츠: 마음 매거진 22편(`tools/content/guide/*.md`), 명상 스크립트 16편(`/meditate/s/{id}/`), 자주 묻는 질문(`tools/content/faq.json`), 사이트 검색(`/search/`)
- 글 추가: `tools/content/guide/` 에 md 파일을 하나 더 만들고 `python3 tools/og.py && python3 tools/build.py`
- 구조화 데이터: Organization·WebSite(검색), Article·FAQPage·BreadcrumbList, HowTo(명상), Event(클래스 일정), DiscussionForumPosting(공개 게시판 글)
- 커뮤니티 글·클래스 상세는 서버에서 제목·설명·본문을 미리 채워서 내보냄 (네이버·다음 수집 대비)
- 사이트맵: `/sitemap.xml`(정적), `/sitemap-community.xml`(클래스·공개 게시판), RSS: `/rss.xml`, AI 답변용: `/llms.txt`, `/llms-full.txt`
- robots.txt 는 함수가 만들며 관리자 → 검색 노출에 넣은 다음 웹마스터도구 PIN을 붙임
- 검색엔진 소유 확인 태그(네이버·구글·빙)는 관리자 → 검색 노출에서 붙여 넣으면 모든 페이지에 들어감
- IndexNow: 공개 게시판 새 글, 클래스 저장 시 자동 알림. 관리자 → 검색 노출 → '전체 주소 다시 알리기'
- 쉼터·오늘의 한 줄·명상 일기, 익명 글은 개인 감정이 담길 수 있어 검색에 내보내지 않음(noindex)
