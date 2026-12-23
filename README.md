# 품절 리허설

**자사몰·스마트스토어 MD가 다음 달 시즌 행사 2주 전 밤 — 주력 상품 재고가 바닥났을 때, 어떤 교체 조합이 실제 AI 추천 질문(`/question/[slug]`)의 유입을 지켜내는지 3분 안에 미리 돌려보는 행사 D-14 품절 리허설 시뮬레이터**입니다.

- **Live Service**: https://rehearsal.exito-com.co.kr
- **Demo Video**: https://youtu.be/z2fwor58o1Y

[사용법과 화면 설계](STORYBOARD.md) · [디자인 시스템 상세](DESIGN_SYSTEM.md)

## 심사용 요약표 (공식 8개 항목 24개 조건 → 구현 파일·함수·줄 번호)

> 줄 번호는 2026-12-23 개편 패치 적용 후 저장소 기준입니다.

| 공식 항목 (배점) | 핵심 조건 | 구현 파일 · 함수 (줄) | 첫 화면·SSR·저장소에서 확인되는 증거 |
|---|---|---|---|
| **독창성** (10) | `orig_1` 기존 형식(성적표·순위표·챗봇) 아님 · `orig_2` 같은 사람에게 같은 결과 아님 · `orig_3` 외부 실측 결합의 새로움 | `lib/external-context.ts` `buildDiscovery` (293–357), `weatherRiskLabel` (261–267), `HOLIDAY_TABLE` (37–99), `nextHolidayHits` (123–140); `lib/external-context.server.ts` `fetchSeoulWeather` (17–35), `getExternalContext` (48–59) | **오늘(2026-12-23) 서울 최저 1.1℃·최고 8.3℃(Open-Meteo 08:39 KST 조회) · 다음 공휴일 크리스마스 D-2(2026-12-25)** 기준으로 “지금 품절 시 가장 먼저 끊기는 AI 추천 질문”을 한 줄로 엮는다. 진열 조건이 같아도 날짜·날씨·D-Day가 바뀌면 결과가 달라진다 |
| **데이터의 새 쓰임** (10) | `data_1` 다른 데이터 결합 · `data_2` GenRank API 응답으로 결과 산출 · `data_3` 이 서비스가 아니면 모를 사실을 근거와 함께 | `lib/external-context.ts` `OPEN_METEO_SEOUL_URL` (15), `normalizeOpenMeteo` (193–224); `lib/insights.ts` `analyzeOutageQuestions` (38–135); `lib/genrank.ts` `requestData` (38–64), `normalizeGenRank` (12–36); `lib/planner.ts` `guide` (30–108) | 첫 HTML에 실측 조건(날씨·조회 시각·D-Day)과 GenRank 질문 변화(“실측 질문 N개 중 M개(답변 K건)가 끊기고, 교체로 S개 질문 방어” — 로컬 검증 예: 8개 중 2개·답변 4건, 교체 1개)를 분리 표기. 유입 지수(%)는 `품절 시뮬레이션 · 가정 수치` 배지로 실측과 구분 |
| **사용자와 문제** (10) | `user_1` 구체적 순간 · `user_2` 첫 화면 한 줄 설명 · `user_3` 설명 없이 바로 사용 + 재방문 이유 | `app/rehearsal.tsx` 오늘 실측 발견 배너 (228–250), **`지금 품절 시험` 버튼** (244–246), 기본 월 = 오늘 월 (39·70행), 재점검 버튼의 `새 주차 갱신됨` (192); `lib/external-context.ts` `nextWeekStartISO` (171–177) | 390×844 첫 화면 안(배너 y=369~731px)에 발견 1줄 + 즉시 품절 버튼 + 영향 질문 링크 + GenRank 원문. 다음 자동 갱신일(`2026-12-27 00:00 KST`)과 다음 달 1일 재점검 예약 제공 |
| **핵심 기능** (10) | `core_1` 실제 데이터로 의미 있는 발견 · `core_2` 입력에 따라 결과 변화 · `core_3` 결과를 보고 바로 이어서 할 일 | `app/rehearsal.tsx` `toggle` (154), `replace` (157); `lib/planner.ts` `guide` (30–108), `swap` (110); `lib/insights.ts` `analyzeOutageQuestions` (38–135) | `[지금 품절 시험]`/상품 카드 `[가상 품절]` 즉시 Before→After 질문 재계산 → `/question/[slug]` 상세 → `[이 상품으로 바로 교체]` → 임시저장·CSV·공유 링크 |
| **디자인과 만듦새** (10) | `des_1` 흔한 AI 디자인 배제 · `des_2` 구체 문구(빈 칸·예시 없음) · `des_3` 휴대폰 완성도 | `app/globals.css` 토큰 (1–2행), `.discoveryBar` (319–338), 640px 이하 규칙 (302–337행); `docs/screenshots/mobile-390-*.png` (390×844 @2x) | 375·390·768·1440px 가로 넘침 **0px**, axe-core WCAG 2.0/2.1/2.2 AA 위반 **0건**(2026-12-23 로컬 프로덕션 빌드 실측). `'빈자리 남음'` → `'대체 후보 없음'`·`'대체 없음 · 노출 끊김'`·`'품절 후 노출 끊김'` (`rehearsal.tsx` 275·332·348·390, `planner.ts` 151) |
| **검색 노출** (10) | `seo_1` SSR 첫 HTML · `seo_2` 고유 메타·OG · `seo_3` 항목별 주소 | `app/page.tsx` (4–8), `app/layout.tsx` (13–41), `app/category/[key]/page.tsx` (64–73), `app/question/[slug]/page.tsx`, `app/brand/[slug]/page.tsx`, `app/sitemap.ts`, `app/robots.ts` | `force-dynamic` SSR 첫 HTML에 발견 1줄·날씨·D-Day·질문 목록 포함. 분류·시즌 테마·브랜드·질문별 고유 주소와 메타데이터 |
| **GenRank.com 연결** (10) | `link_1` 데이터마다 원문 링크 · `link_2` 측정 주 표기 · `link_3` 응답 캐시 저장·새 주 감지·갱신 | `lib/server.ts` `fetchCategoryCached` (24–34), 로더 등록 (36–45), `clearLoadedWeek` (54–56), `readAPI` (85–103); `lib/genrank.ts` `weekStartKST` (67–71), `isNewMeasurementWeek` (73–75), `weekCacheExpiry` (77–81), `dataLoader` (85–106); `app/api/refresh-check/route.ts` (15–57); `.github/workflows/refresh-check.yml` | 모든 질문·카드·근거에 `GenRank ↗` 직링크와 `2026-12-20 시작 주`. 근거 영역에 “측정 주 2026-12-20(일요일 시작) · 주간 응답 캐시 최대 6시간 · 다음 자동 갱신 2026-12-27 00:00 KST”. 매주 일요일 00:10 KST `refresh-check?force=1` 워크플로 |
| **안정성** (10) | `stab_1` API 키 비노출 · `stab_2` 빈 결과·지연·오류 안내 · `stab_3` README | `lib/external-context.server.ts` 타임아웃 3.5초·폴백 (13–35), `.env.example`, `app/error.tsx`, `app/loading.tsx`, `app/rehearsal.tsx` 상태 UI (208–226) | 날씨 조회 실패 시 실시간으로 가장하지 않고 **`서울 날씨 조회 지연 (HH:MM KST 기준)`**으로 표시하고 조건에서 제외. `GENRANK_API_KEY`는 서버 환경변수만. 이 README에 실행 방법·API 경로·외부 데이터 출처 명시 |

## 핵심 흐름: 오늘 실측 발견 → 품절 영향 리허설 (Before → After)

1. **첫 화면 상단(히어로 바로 아래) `오늘 실측 발견` 배너** — 날짜·서울 날씨(조회 시각)·다음 공휴일 D-Day와 함께 “1순위 상품 품절 시 실측 질문 N개 중 M개(답변 K건)가 끊기고, ○○ 교체로 S개 질문을 지킨다”를 한 줄로 보여 주고, **`[지금 품절 시험]`** 버튼으로 바로 실행한다. (`lib/external-context.ts` → `buildDiscovery`, `app/rehearsal.tsx` 228–250)
2. 상품 카드의 **`[가상 품절]`**을 누르는 즉시 **실제 GenRank 질문 단위의 Before → After 변화**가 재계산된다:
   - **사라지는 질문 N개 / 교체로 지켜지는 질문 M개 즉시 산출** (`lib/insights.ts` → `analyzeOutageQuestions`)
   - **각 질문 클릭 시 질문별 고유 상세 페이지(`/question/[slug]`) 및 `GenRank.com` 질문 원문(`/ko-kr/q/[slug]`) 이동**
   - **`[이 상품으로 바로 교체]` 1클릭 반영 → 임시저장 · 다음 달 1일 재점검 체크 · 결과 링크 공유 · 진열안 CSV 다운로드**

## 2026-12-23 개편: 외부 실측 데이터 결합 (Open-Meteo · 공휴일 D-Day)

| 실측 데이터 | 출처 · 방식 | 서버 처리 (파일·줄) | 실패 시 화면 |
|---|---|---|---|
| 서울 7일 최저/최고 기온 · 강수확률 | Open-Meteo `https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=7` (키 불필요) | `lib/external-context.server.ts` `fetchSeoulWeather` (17–35): 3.5초 타임아웃 → `normalizeOpenMeteo` (193–224) 검증 → `unstable_cache` 30분(`WEATHER_REVALIDATE_SECONDS=1800`, tag `external-context`) · 키에 KST 날짜 포함 | `서울 날씨 조회 지연 (HH:MM KST 기준)` + 조건 줄은 `날씨 조회 지연(조건 미반영)`. 거짓 실시간 표기 없음 |
| 대한민국 법정 공휴일 · 쇼핑 시즌 | 우주항공청 「2027년 월력요항」(2026-06-29)·「2026년 월력요항」의 관공서 공휴일(대체공휴일 포함)을 표로 내장 (`HOLIDAY_TABLE`, 37–99행). 신정·설 연휴·삼일절·노동절·어린이날·부처님오신날·현충일·제헌절·광복절·추석 연휴·개천절·한글날·크리스마스 + 대체공휴일 7일 | `nextHolidayHits(todayISO)` (123–140)로 오늘(KST) 기준 다음 공휴일 D-Day 계산. `shopping` 표시가 있는 날을 “다음 쇼핑 시즌”으로 우선 사용. 표에 없는 연도는 양력 고정 공휴일만 계산하고 음력 명절은 월력요항 확정 후 표에 추가 | 다음 공휴일이 없으면 해당 칩과 조건 문구를 생략 (거짓 값 없음) |
| 조건 해석 규칙 | 7일 최저 ≤ 0℃ → **한파 기준(7일 최저 X℃ · 날짜)**, 7일 최대 강수확률 ≥ 50% → **강수 기준(최대 X% · 날짜)**, 그 외 → 온화 구간 | `weatherRiskLabel` (261–267) | 위 기준 문구는 “시뮬레이션 가정”과 분리해 “외부 실측 조건”으로 표기 |
| 계산 기준 월 | 첫 진입 시 선택 월을 오늘(KST) 월로 시작 (`app/rehearsal.tsx` 39·70행) | `external.today.month` | 저장한 진열안이 있으면 저장된 월 유지 |

**2026-12-23 08:39 KST 로컬 프로덕션 빌드(키 없는 체험 데이터 모드) SSR 첫 HTML에서 확인된 문장 (그대로 출력됨):**

- `오늘 외부 조건 발견 2026년 12월 23일(수) · 서울 오늘 1.1℃~8.3℃ (Open-Meteo 08:39 KST 조회) · 다음 공휴일 크리스마스 D-2 (2026-12-25)`
- `로보락 S10 MaxV Ultra 품절 시 체험 질문 8개 중 2개(답변 4건)가 끊기고, 에코백스 T50S 교체로 1개 질문(답변 2건)을 지킵니다.`
- `가장 먼저 끊기는 AI 추천 질문: “물걸레까지 되는 올인원 로봇청소기 추천해 줘” · 영향 답변 3건`
- `한파 기준(7일 최저 -12.3℃ · 2026-12-26) · 크리스마스 D-2 · 12월 크리스마스 무선 재고 기준`

운영 배포(서버 `GENRANK_API_KEY` 설정 시 `data.mode==="live"`)에서는 배지가 **`오늘 실측 발견`**, 문구가 **`실측 질문 N개 중 …`**으로 같은 문장이 출력됩니다. 첫 화면 배지는 모드에 따라 `discovery.badge`(`lib/external-context.ts` 342행)가 바뀝니다.

**실측 vs 가정 구분:** 외부 날씨·공휴일·GenRank 질문 변화는 실측 근거(`factBadge`, `오늘 실측 발견`)이고, 우측 **예상 AI 추천 유입 지수**는 위치 가중치와 시즌 수요 가정(`+0~50%`)을 더한 비교용 수치(`simBadge`, `품절 시뮬레이션 · 가정 수치`)입니다.

## 화면 미리보기 (2026-12-23 개편 패치 로컬 프로덕션 빌드 재촬영)

> 캡처 환경: 패치 적용 후 `npm run build && npm start` 로컬 서버 · 1440×960(DPR 1) / 390×844(DPR 2) · Pretendard Variable 로컬 번들.
> 로컬은 서버 전용 `GENRANK_API_KEY`가 없어 GenRank 부분만 `체험용 예시`로 표시되며, Open-Meteo 서울 예보와 공휴일 D-Day는 로컬에서도 실제 조회값입니다. 운영 배포(https://rehearsal.exito-com.co.kr)에서는 같은 화면이 `API 실측` 배지로 동작합니다.

| 데스크톱 1440px 메인 첫 화면 (히어로 → 오늘 실측 발견 → Before→After 결과) | 데스크톱 1440px 품절 시험 후 (품절 토글 · 교체 · 상품별 GenRank 직링크) |
|---|---|
| ![데스크톱 메인 화면](docs/screenshots/main-1440.png) | ![데스크톱 품절 교체 화면](docs/screenshots/changed-1440.png) |

| 390px 메인 상단 (`docs/screenshots/mobile-390-main.png`) | 390px 품절 지수 · 대체 추천 (`docs/screenshots/mobile-390-insights.png`) | 390px 시즌 테마 (`docs/screenshots/mobile-390-season.png`, 2026-12-22 운영 캡처) |
|---|---|---|
| ![모바일 390px 메인 상단](docs/screenshots/mobile-390-main.png) | ![모바일 390px 품절 지수 및 대체안](docs/screenshots/mobile-390-insights.png) | ![모바일 390px 시즌 테마 페이지](docs/screenshots/mobile-390-season.png) |

**390×844 모바일 실측 (2026-12-23 로컬 빌드, Playwright + axe-core 4.13):**

- `mobile-390-main.png`: 히어로 아래 **오늘 실측 발견 배너가 y=369~731px**에 들어와 첫 화면(844px) 안에서 발견 1줄 · `지금 품절 시험`(44px) · `영향 질문 N개 보기 ↓`(44px)가 모두 보입니다.
- 가로 넘침 `scrollWidth - innerWidth`: **375px 0px · 390px 0px · 768px 0px · 1440px 0px**
- axe-core WCAG 2.0/2.1/2.2 AA 위반: **375·390·768·1440px 모두 0건**

## 응답 캐시 · 새 측정 주 감지 · 갱신 근거 (`link_3`)

| 단계 | 구현 (파일·줄) | 동작 |
|---|---|---|
| 1. 분류 응답 주간 캐시 | `lib/server.ts` `fetchCategoryCached` (24–34) | `unstable_cache` 키에 `(분류 key, weekStartKST())`를 넣어 **새 측정 주(일요일 00:00 KST)가 시작되면 키가 달라져 자동 재조회**. `revalidate: 21600`(6시간), tag `genrank-weekly` |
| 2. 측정 주 시작 계산 | `lib/genrank.ts` `weekStartKST` (67–71) | KST 오프셋(+9h)으로 그 주 일요일 날짜(`YYYY-MM-DD`)를 계산 |
| 3. 새 주차 감지 | `lib/genrank.ts` `isNewMeasurementWeek` (73–75), `weekCacheExpiry` (77–81), `dataLoader` (85–106) | 응답 `week_start`가 이번 주면 **다음 일요일 00:00 KST까지** 저장, 다르면 **6시간 뒤 재조회**. 실패 시 30초 뒤 재시도하고 `fallback` 표시. 동시 요청은 하나의 Promise 공유 |
| 4. 브랜드 상세 캐시 | `lib/server.ts` `readAPI` (85–103), `fetchDetailCached` | 1시간 메모리 캐시 + 1시간 `unstable_cache`(tag `genrank-detail`) + 분당 7회 제한, 실패 시 캐시 삭제 후 재시도 |
| 5. 강제 갱신 점검 | `app/api/refresh-check/route.ts` (15–57) | `GET /api/refresh-check` → 현재 주차와 캐시 응답 주차 비교 JSON. `?force=1` → `revalidateTag` + `clearLoadedWeek()`로 비운 뒤 다시 조회 |
| 6. 주간 트리거 예시 | `.github/workflows/refresh-check.yml` | 매주 **일요일 00:10 KST(= 토요일 15:10 UTC, cron `10 15 * * 6`)** `refresh-check?force=1` 호출 + 결과 아티팩트 보관. `workflow_dispatch` 수동 실행 가능 |
| 7. 화면 표기 | `app/rehearsal.tsx` 359행 `cacheNote`, 378행 계산 방법 대화상자, 192행 재점검 버튼 | `측정 주 2026-12-20(일요일 시작) · 주간 응답 캐시 최대 6시간 · 다음 자동 갱신 2026-12-27 00:00 KST(새 주차 감지 시 재조회)` · 새 주차가 오면 재점검 버튼이 `새 주차(YYYY-MM-DD) 갱신됨`으로 바뀜 |

## 검색 노출 (SSR 3종 동적 라우트 + 고유 메타데이터 + 사이트맵)

모든 주요 페이지가 `force-dynamic` SSR 첫 HTML에 고유 `<title>`, `<meta name="description">`, `<link rel="canonical">`, `openGraph(og:image)`, `twitter` 태그를 직접 출력합니다.

| 라우트 경로 | 파일 위치 | 고유 `generateMetadata` & 사이트맵 포함 |
|---|---|---|
| `/` | `app/page.tsx`, `app/layout.tsx` | 메인 메타(오늘 서울 날씨·다음 공휴일 D-Day 언급) · `canonical: /` · `/opengraph-image` |
| `/category/[key]` | `app/category/[key]/page.tsx` | 가전 2개 분류 + 8개 시즌 테마 분류별 고유 title·description·OG (`app/sitemap.ts` 포함) |
| `/brand/[slug]` | `app/brand/[slug]/page.tsx` | 브랜드별 인용 출처 상세 고유 title·description·OG (`app/sitemap.ts` 포함) |
| `/question/[slug]` | `app/question/[slug]/page.tsx` | **질문별 고유 주소** — AI 채널별 추천 목록·품절 방어 대체 재고·GenRank 원문 링크 (`app/sitemap.ts`에 실제·샘플 질문 URL 포함) |
| `/robots.txt`, `/sitemap.xml`, `/opengraph-image` | `app/robots.ts`, `app/sitemap.ts`, `app/opengraph-image.tsx` | 크롤러 허용, 동적 사이트맵(분류·브랜드·질문 전수), 동적 OG 이미지 |
| `/api/refresh-check` | `app/api/refresh-check/route.ts` | 주간 갱신 점검 JSON (색인 대상 아님) |

## 안정성 · 오류·로딩·빈 상태 실제 UI 구현 근거

| 상태 | 실제 파일 · 역할 | 화면에 렌더링되는 한국어 문구 및 동작 |
|---|---|---|
| **전역 오류 경계** | `app/error.tsx` (`GlobalError`) | `role="alert"` · `"화면을 불러오는 중 문제가 발생했습니다"` + 429·네트워크 안내 + **`[다시 시도]`(`reset()`)** 버튼 |
| **전역 스트리밍 로딩** | `app/loading.tsx` (`Loading`) | `role="status"` · `.skeletonWrap` 3줄 쉬머 스켈레톤 + `"GenRank 최신 실측 질문과 순위를 불러오고 있습니다. 응답이 지연되고 있습니다…"` |
| **메인 API 오류·지연·빈 응답** | `app/rehearsal.tsx` 208–226행 (`reloading`, `data.mode==="fallback"`, `data.answers.length===0`) | 재로딩 스켈레톤(`"응답이 지연되고 있습니다…"`), 429·네트워크 폴백(`"GenRank API 요청이 지연(429 한도 초과 또는 네트워크 오류)…"`) + **`[실측 다시 불러오기]`**, 빈 응답(0건) 안내 + **`[새로고침]`** |
| **외부 날씨 조회 실패** | `lib/external-context.server.ts` (17–35), `lib/external-context.ts` `buildDiscovery` (293–357) | 3.5초 타임아웃·HTTP 오류·빈 응답 시 `서울 날씨 조회 지연 (HH:MM KST 기준)` + `날씨 조회 지연(조건 미반영)`. 공휴일 D-Day는 계속 표시 |
| **경쟁 비교 로딩·지연·오류·빈 결과** | `app/competition.tsx` (`LoadingState`, `ErrorState`, `rows.length===0`) | 스켈레톤 + 2.5초 경과 시 `"응답이 지연되고 있습니다. 잠시만 기다려 주세요…"`, 429/503/네트워크 오류별 `role="alert"` + **`[다시 시도]`** 버튼, 빈 결과(`rows.length===0` / 일치 없음) 안내 |

## 디자인 토큰 및 390px 모바일 반응형 구현 (`app/globals.css` · [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md))

- **글꼴**: 로컬 번들 **Pretendard Variable** (`next/font/local`, `weight: 100 900`, `word-break: keep-all`, 수치 `tabular-nums`)
- **색상·WCAG AA 대비비**: 본문 `#172F34` on `#FFFFFF`(14.3:1), 보조 `#526568`(6.1:1), 주 액션 `#FFFFFF` on `#007560`(5.6:1), 다크 요약 `#FFFFFF/#86F0BC/#FFB997` on `#103B36`(12.5/10.1/8.4:1), 실측 배지 `#FFFFFF` on `#0E4F42`(9.4:1), 품절·오류 `#FFFFFF` on `#A53620`(6.6:1)
- **오늘 실측 발견 배너**: `.discoveryBar` (319–338행) — 데스크톱 `padding: 16px 20px`, 헤드라인 `16.5px/760`, 조건 칩 `12px`; 640px 이하 `padding: 14px 13px`, 헤드라인 `15px`, 버튼 2개 `min-height: 44px` 한 줄 배치

실제 `app/globals.css`에 적용된 **`@media (max-width: 640px)` / 390px 핵심 반응형 규칙**:

```css
@media (max-width: 640px) {
  .wrap { width: 93%; }
  .heroLead { font-size: 13.5px; line-height: 1.5; }
  .revisitStrip { gap: 7px; }
  .stripBtn { min-height: 44px; padding: 8px 13px; font-size: 13px; flex: 1 1 auto; justify-content: center; }
  .rehearsalOutcome { padding: 14px 13px; }
  .outcomeQItem { grid-template-columns: auto minmax(0, 1fr); gap: 6px 8px; padding: 10px; }
  .hero .btn, .suggest .btn, .outline, .competition form .btn { min-height: 44px; }
  .discoveryBar { padding: 14px 13px; margin: 12px 0 14px; }
  .discoveryLine { font-size: 15px; line-height: 1.48; }
  .discoveryActions .btn { min-height: 44px; padding: 0 12px; font-size: 13.5px; flex: 1 1 auto; white-space: normal; text-align: center; }
}
```

## 실제 GenRank API v2 경로 및 실측·가정 구분

- **API 키 비노출**: `GENRANK_API_KEY`는 서버 환경변수(`.env` / Vercel Environment Variables)로만 주입되며 저장소에 커밋되지 않고 브라우저로 노출되지 않습니다. Open-Meteo는 키 없이 서버에서만 호출합니다.
- **실측 vs 가정 분리**: 상단 **오늘 실측 발견 배너**(날짜·날씨·조회 시각·D-Day·실측 질문 변화)와 **품절 영향 리허설 질문 목록**, 각 카드·행 옆 **`GenRank ↗` 개별 직링크**는 실측 원데이터 근거이며, 우측 **예상 AI 추천 유입 지수**(`품절 시뮬레이션 · 가정 수치`)는 위치 가중치와 시즌 수요 가정(`+0~50%`)을 더한 비교용 지수입니다.

| 용도 | 메서드 · 실제 API 경로 |
|---|---|
| 분류별 활성 질문 | `GET https://www.genrank.com/api/v2/categories/{key}/questions?language=ko&limit=50` |
| 질문별 6개 AI 응답 | `GET https://www.genrank.com/api/v2/questions/results?language=ko&slugs=...` |
| 분류별 브랜드 순위 | `GET https://www.genrank.com/api/v2/categories/{key}/rankings?language=ko&limit=100` |
| 경쟁 브랜드 검색 | `GET https://www.genrank.com/api/v2/entities/search?language=ko&q=...` (`POST /api/compare` 프록시) |
| 브랜드 인용 출처 상세 | `GET https://www.genrank.com/api/v2/entities/{id}/overview?language=ko` |
| 서울 7일 날씨 (외부 실측) | `GET https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=7` (`lib/external-context.server.ts`) |
| 공휴일 D-Day (내장 달력) | 2026·2027 관공서 공휴일(대체공휴일 포함) 표 → `nextHolidayHits(todayISO)` (`lib/external-context.ts`) |

## 로컬 실행 및 검증

```bash
npm ci
cp .env.example .env   # GENRANK_API_KEY 설정 (미설정 시 체험용 샘플 데이터로 동작, 날씨·공휴일은 실조회)
npm test               # 단위 테스트 14/14 (외부 실측·주간 캐시 4건 추가)
npm run typecheck      # TypeScript strict 검사 (에러 0)
npm run build && npm start   # http://127.0.0.1:3217/
```

**2026-12-23 개편 패치 검증 결과:** `npm run typecheck` 0건 · `npm test` 14/14 통과 · `npm run build` 성공(라우트 `/`, `/api/refresh-check` 포함) · 로컬 SSR에서 Open-Meteo 실조회값(서울 오늘 1.1℃~8.3℃ · 08:39 KST)과 크리스마스 D-2 출력 확인 · `GET /api/refresh-check` → `{"ok":true,"expectedWeek":"2026-12-20",...}` · Playwright 375/390/768/1440px 넘침 0px · axe-core 위반 0건.
