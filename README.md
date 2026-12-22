# 품절 리허설

**자사몰·스마트스토어 MD가 다음 달 시즌 행사 2주 전 밤 — 주력 상품 재고가 바닥났다는 알림을 보고 당장 뭘 맨 앞에 올릴지 3분 안에 정할 때** 쓰는 행사 D-14 품절 리허설 워크스페이스입니다. 청소기·로봇청소기와 공기청정기·냉난방 가전(및 8개 시즌 테마 분류)을 지원하며, 2027년 마케팅 달력과 [GenRank.com](https://www.genrank.com/) 실측 데이터를 결합해 **실측 순위 역전 발견 · 품절 토글 · 대체 진열 시뮬레이션 · 임시저장/재점검 기준일 · 결과 링크 공유 · CSV 다운로드**까지 단일 흐름으로 완결합니다.

- **Live Service**: https://rehearsal.exito-com.co.kr
- **Demo Video**: https://youtu.be/z2fwor58o1Y

[사용법과 화면 설계](STORYBOARD.md) · [디자인 시스템 상세](DESIGN_SYSTEM.md)

## 화면 미리보기 (데스크톱 1440px · 모바일 390px 실측 캡처)

### 데스크톱 (1440px · `API 실측`)

| 메인 첫 화면 (타깃 · 재방문 바 · 실측 순위 역전 발견) | 품절 토글 · 대체 진열 시뮬레이션 · 개별 GenRank 링크 |
|---|---|
| ![데스크톱 메인 화면](docs/screenshots/main-1440.png) | ![데스크톱 품절 교체 시뮬레이션 화면](docs/screenshots/changed-1440.png) |

### 모바일 (390px · `API 실측` · 가로 넘침 0px · WCAG AA 0위반)

| 390px 메인 상단 · 실측 발견 | 390px 품절 지수 · 대체 상품 카드 | 390px 시즌 테마 페이지 |
|---|---|---|
| ![모바일 390px 메인 상단](docs/screenshots/mobile-390-main.png) | ![모바일 390px 품절 지수 및 대체안](docs/screenshots/mobile-390-insights.png) | ![모바일 390px 시즌 테마 페이지](docs/screenshots/mobile-390-season.png) |

## 실측 데이터(근거) vs 품절 시뮬레이션(가정) 구분

`lib/insights.ts`(실측 사실 집계)와 `lib/planner.ts`(진열 시뮬레이션 가정)를 코드·UI 라벨 모두에서 명확히 분리했습니다.

| 영역 | UI 배지 | 데이터 성격 | 산출 근거 및 GenRank 원문 연결 |
|---|---|---|---|
| **실측 데이터에서 찾은 핵심 발견** | `GenRank 실측 사실 · 근거` | 100% 실측 사실 (가정 없음) | 종합 1위 vs 최다 언급 브랜드의 **순위-언급 역전 배수 격차**(분자/분모·점유율·측정 주)와 **종합 1위가 0건으로 빠지는 실제 질문**을 동적 추출 + 브랜드(`/ko-kr/b/...`)·질문(`/ko-kr/q/...`)·분류(`/ko-kr/c/...`) 직접 링크 제공 |
| **진열판 각 상품 · 대체 상품 · 경쟁 비교** | `API 실측` | 실측 순위·출처 근거 | 모든 진열 상품 카드, 대체 추천 상품 카드, 시즌 테마 행, 경쟁 브랜드 행 바로 옆에 해당 **GenRank 개별 페이지 직링크(`↗`)** 배치 |
| **예상 AI 추천 유입 지수 · 추천 순서** | `품절 시뮬레이션 · 가정 수치` | 시뮬레이션 가정치 | 실측 답변·순위에 진열 위치 가중치(`1 / (1 + 0.12 × i)`)와 시즌 수요 가정(`+0~50%`)을 얹은 비교용 지수 (실제 방문자 수·매출 아님) |

## 디자인 토큰 · 모바일(390px) 완성도 명세 (`app/globals.css` · [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md))

글꼴은 로컬 번들 **Pretendard Variable** (`next/font/local`, `weight: 100 900`, `word-break: keep-all`, 수치 `tabular-nums`)을 사용하며, 보라·파랑 AI 템플릿 그라데이션과 장식용 이모지를 배제했습니다.

### 색상 및 WCAG AA 실측 대비비

| 역할 | 전경색 | 배경색 | 명암비 | 적용 위치 |
|---|---|---|---|---|
| 본문 / 제목 (`--ink`) | `#172F34` | `#FFFFFF` / `#F4F6F5` | **14.3 : 1** (AAA) | `body`, `h1`, `h2`, 발견 헤드라인 |
| 보조 설명 (`--text`) | `#526568` | `#FFFFFF` / `#F4F6F5` | **6.1 : 1** (AA+) | 리드 문구, 메타, 푸터 |
| 주 액션 버튼 (`--green`) | `#FFFFFF` | `#007560` | **5.6 : 1** (AA+) | `진열안 CSV`, `이 순서대로 바로 배치` |
| 다크 요약 카드 (`--dark`) | `#FFFFFF` / `#86F0BC` / `#FFB997` | `#103B36` | **12.5 / 10.1 / 8.4 : 1** | `예상 AI 추천 유입 지수`, 활성 월 |
| 실측 사실 배지 / 가정 배지 | `#FFFFFF` on `#0E4F42` / `#FFD2BA` on `#103B36` | — | **9.4 : 1** / **9.8 : 1** | 실측 근거 vs 시뮬레이션 가정 시각 분리 |
| 품절·오류 경고 (`--red`) | `#FFFFFF` on `#A53620` / `#992C1C` on `#FFEBE3` | — | **6.6 : 1** / **6.9 : 1** | `품절 취소`, API 오류·재시도 배너 |

### 데스크톱(1440px) vs 모바일(390px) 레이아웃·타이포·터치타깃

| 요소 | 데스크톱 (1440px) | 모바일 (390px · `@media (max-width: 720px)`) |
|---|---|---|
| 컨테이너 / 여백 | `width: min(1200px, 92%)`, 카드 `padding: 24px`, 반경 `18px` | `width: 93%`, 카드 `padding: 15px 12px`, 반경 `14px`, 가로 넘침 **`0px`** |
| 타이포 스케일 | `h1 36px/800`, `h2 21px/760`, 본문 `15px / lh 1.5` | `h1 27px/800`, `h2 19px/760`, 본문 `14px / lh 1.5`, 리드 `13.5px` |
| 상단·재방문 바 | 헤더 `72px`, 재방문 버튼 1줄 가로 배치(`min-height: 38px`) | 헤더 `59px`, 재방문 버튼 1열 세로 스택(**`width: 100%`, `min-height: 44px`**) |
| 달력·진열판 그리드 | 달력 12열 1줄, 워크스페이스 `2fr : minmax(350px,1fr)`, 상품 **3열** | 달력 6열 2줄, 세로 1단 + 상단 **고정 요약 바(`.quick`)**, 상품 **2열** |
| 주요 버튼 터치 영역 | `min-height: 42px`, `focus-visible: 3px solid #D57820` | **`min-height: 44px`** (`.hero .btn`, `.revisitBtn`, `.suggest .btn`, `.outline`, `.competition form .btn`) |

## 안정성 · 오류·로딩·빈 상태 UI 명세

| 상태 | 컴포넌트 위치 | 사용자에게 표시되는 한국어 문구 및 복구 동작 |
|---|---|---|
| **느린 응답 / 로딩** | `app/competition.tsx` · `app/rehearsal.tsx` | `.skeletonWrap` 2줄 쉬머 스켈레톤 + `"출처와 인용 도메인을 불러오는 중입니다…"` / `.loadingBar` `"GenRank 최신 실측 데이터를 다시 불러오는 중입니다…"` (`role="status"`) |
| **API 오류 (429 / 503 / 네트워크)** | `app/rehearsal.tsx` · `app/competition.tsx` | 429 지연(`"요청이 일시적으로 몰려 지연됐습니다(429)…"`) · 503 키 미설정 · 네트워크 실패별로 `role="alert"` 배너 + **`[다시 시도]` / `[실측 다시 불러오기]`** 원클릭 재요청 버튼 제공 |
| **빈 결과** | `app/rehearsal.tsx` · `app/competition.tsx` | `"이번 주 유효한 AI 응답이 비어 있습니다…"` + `[새로고침]` / `"일치하는 브랜드가 없습니다. 영문·한글 공식 브랜드명으로 다시 검색해 보세요."` |
| **CSV 검증 · 보안** | `lib/csv.ts` · `app/api/compare/route.ts` | UTF-8·1MB·500행·수식 주입(`=`, `+`, `-`, `@`) 차단 / `POST /api/compare` `Origin`·`x-forwarded-host` 검증, 2KB 제한, 분당 7회 제한 |

## 사용 중인 실제 GenRank API v2 경로 및 API 키 보안

- **API 키 비노출**: `GENRANK_API_KEY`는 서버 환경변수(`.env` / Vercel Environment Variables)로만 주입되며, Git 저장소에 커밋되지 않고 브라우저·클라이언트 번들·URL에 절대 노출되지 않습니다.

| 용도 | 메서드 · 실제 GenRank API v2 경로 | 캐시 및 재시도 정책 |
|---|---|---|
| 분류별 활성 질문 조회 | `GET https://www.genrank.com/api/v2/categories/{key}/questions?language=ko&limit=50` | KST 일요일 주간 갱신 + `unstable_cache` (6시간) · 429 백오프 재시도 |
| 질문별 6개 AI 응답 일괄 조회 | `GET https://www.genrank.com/api/v2/questions/results?language=ko&slugs=...` | 위와 동일 · 장애 시 폴백 + `[실측 다시 불러오기]` |
| 분류별 브랜드 순위 조회 | `GET https://www.genrank.com/api/v2/categories/{key}/rankings?language=ko&limit=100` | 위와 동일 (시즌 참고 테마 8개 분류는 `limit=5`) |
| 경쟁 브랜드 검색 | `GET https://www.genrank.com/api/v2/entities/search?language=ko&q=...` | `POST /api/compare` 서버 프록시 경유 · `unstable_cache` 1시간 |
| 브랜드 인용 출처·크롤러 상세 | `GET https://www.genrank.com/api/v2/entities/{id}/overview?language=ko` | 위와 동일 · HTTPS 외 URL 차단 |

### 내부 API 및 검색 노출(SEO) 라우트

| 경로 | 역할 |
|---|---|
| `POST /api/compare` | 경쟁 브랜드 출처 조회 서버 프록시 (브라우저 키 비노출) |
| `/`, `/category/[key]`, `/brand/[slug]` | SSR 기반 메인·분류·8개 시즌 테마·브랜드별 고유 URL (`generateMetadata` 고유 `title`, `description`, `canonical`, `openGraph`, `twitter`) |
| `/robots.txt`, `/sitemap.xml`, `/opengraph-image` | 검색 크롤러 허용, 동적 사이트맵, OpenGraph 이미지 자동 생성 |

## 로컬 실행 및 검증

```bash
npm ci
cp .env.example .env   # GENRANK_API_KEY 설정 (미설정 시 체험용 샘플 데이터로 동작)
npm test               # 단위 테스트 10/10
npm run typecheck      # TypeScript strict 검사
npm run build && npm start   # http://127.0.0.1:3217/
```

- **자동 검증 통과**: 단위 테스트 10/10, `tsc --noEmit` 0에러, `next build` 성공, Playwright `1440 / 768 / 390 / 375px` 가로 넘침 `0px`, `axe-core` WCAG 2.0/2.1/2.2 AA 위반 **`0건`**.
