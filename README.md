# 품절 리허설

**자사몰·스마트스토어 MD가 다음 달 시즌 행사 2주 전 밤 — 주력 상품 재고가 바닥났을 때, 어떤 교체 조합이 실제 AI 추천 질문(`/question/[slug]`)의 유입을 지켜내는지 3분 안에 미리 돌려보는 행사 D-14 품절 리허설 시뮬레이터**입니다.

- **Live Service**: https://rehearsal.exito-com.co.kr
- **Demo Video**: https://youtu.be/z2fwor58o1Y

[사용법과 화면 설계](STORYBOARD.md) · [디자인 시스템 상세](DESIGN_SYSTEM.md)

## 핵심 흐름: 품절 영향 리허설 (Before → After)

상품 카드의 **`[가상 품절]`**을 누르는 즉시, 단순 순위표가 아니라 **실제 GenRank 질문 단위의 Before → After 변화**가 재계산됩니다:

1. **사라지는 질문 N개 / 교체로 지켜지는 질문 M개 즉시 산출** (`lib/insights.ts` → `analyzeOutageQuestions`)
2. **각 질문 클릭 시 질문별 고유 상세 페이지(`/question/[slug]`) 및 `GenRank.com` 질문 원문(`/ko-kr/q/[slug]`) 이동**
3. **`[이 상품으로 바로 교체]` 1클릭 반영 → 임시저장 · 다음 달 1일 재점검 체크 · 결과 링크 공유 · 진열안 CSV 다운로드**

## 화면 미리보기 (데스크톱 1440px · 모바일 390px 실측 캡처)

### 데스크톱 (1440px · `API 실측`)

| 메인 첫 화면 (행사 D-14 품절 리허설 · Before → After 질문 변화) | 품절 토글 · 대체 상품 교체 · 상품별 GenRank 직링크 |
|---|---|
| ![데스크톱 메인 화면](docs/screenshots/main-1440.png) | ![데스크톱 품절 교체 화면](docs/screenshots/changed-1440.png) |

### 모바일 (390px · `API 실측` · 가로 넘침 0px · WCAG AA 0위반)

| 390px 메인 상단 · Before→After 질문 (`docs/screenshots/mobile-390-main.png`) | 390px 품절 지수 · 대체 추천 (`docs/screenshots/mobile-390-insights.png`) | 390px 시즌 테마 (`docs/screenshots/mobile-390-season.png`) |
|---|---|---|
| ![모바일 390px 메인 상단](docs/screenshots/mobile-390-main.png) | ![모바일 390px 품절 지수 및 대체안](docs/screenshots/mobile-390-insights.png) | ![모바일 390px 시즌 테마 페이지](docs/screenshots/mobile-390-season.png) |

## 검색 노출 (SSR 3종 동적 라우트 + 고유 메타데이터 + 사이트맵)

모든 주요 페이지가 `force-dynamic` SSR 첫 HTML에 고유 `<title>`, `<meta name="description">`, `<link rel="canonical">`, `openGraph(og:image)`, `twitter` 태그를 직접 출력합니다.

| 라우트 경로 | 파일 위치 | 고유 `generateMetadata` & 사이트맵 포함 |
|---|---|---|
| `/` | `app/page.tsx`, `app/layout.tsx` | 메인 메타 · `canonical: /` · `/opengraph-image` |
| `/category/[key]` | `app/category/[key]/page.tsx` | 가전 2개 분류 + 8개 시즌 테마 분류별 고유 title·description·OG (`app/sitemap.ts` 포함) |
| `/brand/[slug]` | `app/brand/[slug]/page.tsx` | 브랜드별 인용 출처 상세 고유 title·description·OG (`app/sitemap.ts` 포함) |
| `/question/[slug]` | `app/question/[slug]/page.tsx` | **질문별 고유 주소** — AI 채널별 추천 목록·품절 방어 대체 재고·GenRank 원문 링크 (`app/sitemap.ts`에 실제·샘플 질문 URL 포함) |
| `/robots.txt`, `/sitemap.xml`, `/opengraph-image` | `app/robots.ts`, `app/sitemap.ts`, `app/opengraph-image.tsx` | 크롤러 허용, 동적 사이트맵(분류·브랜드·질문 전수), 동적 OG 이미지 |

## 안정성 · 오류·로딩·빈 상태 실제 UI 구현 근거

| 상태 | 실제 파일 · 역할 | 화면에 렌더링되는 한국어 문구 및 동작 |
|---|---|---|
| **전역 오류 경계** | `app/error.tsx` (`GlobalError`) | `role="alert"` · `"화면을 불러오는 중 문제가 발생했습니다"` + 429·네트워크 안내 + **`[다시 시도]`(`reset()`)** 버튼 |
| **전역 스트리밍 로딩** | `app/loading.tsx` (`Loading`) | `role="status"` · `.skeletonWrap` 3줄 쉬머 스켈레톤 + `"GenRank 최신 실측 질문과 순위를 불러오고 있습니다. 응답이 지연되고 있습니다…"` |
| **메인 API 오류·지연·빈 응답** | `app/rehearsal.tsx` (`reloading`, `data.mode==="fallback"`, `data.answers.length===0`) | 재로딩 스켈레톤(`"응답이 지연되고 있습니다…"`), 429·네트워크 폴백(`"GenRank API 요청이 지연(429 한도 초과 또는 네트워크 오류)…"`) + **`[실측 다시 불러오기]`**, 빈 응답(0건) 안내 + **`[새로고침]`** |
| **경쟁 비교 로딩·지연·오류·빈 결과** | `app/competition.tsx` (`LoadingState`, `ErrorState`, `rows.length===0`) | 스켈레톤 + 2.5초 경과 시 `"응답이 지연되고 있습니다. 잠시만 기다려 주세요…"`, 429/503/네트워크 오류별 `role="alert"` + **`[다시 시도]`** 버튼, 빈 결과(`rows.length===0` / 일치 없음) 안내 |

## 디자인 토큰 및 390px 모바일 반응형 구현 (`app/globals.css` · [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md))

- **글꼴**: 로컬 번들 **Pretendard Variable** (`next/font/local`, `weight: 100 900`, `word-break: keep-all`, 수치 `tabular-nums`)
- **색상·WCAG AA 대비비**: 본문 `#172F34` on `#FFFFFF`(14.3:1), 보조 `#526568`(6.1:1), 주 액션 `#FFFFFF` on `#007560`(5.6:1), 다크 요약 `#FFFFFF/#86F0BC/#FFB997` on `#103B36`(12.5/10.1/8.4:1), 실측 배지 `#FFFFFF` on `#0E4F42`(9.4:1), 품절·오류 `#FFFFFF` on `#A53620`(6.6:1)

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
}
```

## 실제 GenRank API v2 경로 및 실측·가정 구분

- **API 키 비노출**: `GENRANK_API_KEY`는 서버 환경변수(`.env` / Vercel Environment Variables)로만 주입되며 저장소에 커밋되지 않고 브라우저로 노출되지 않습니다.
- **실측 vs 가정 분리**: 상단 **품절 영향 리허설 질문 목록**(`GenRank 실측 질문 리허설`)과 각 카드·행 옆 **`GenRank ↗` 개별 직링크**는 실측 원데이터 근거이며, 우측 **예상 AI 추천 유입 지수**(`품절 시뮬레이션 · 가정 수치`)는 위치 가중치와 시즌 수요 가정(`+0~50%`)을 더한 비교용 지수입니다.

| 용도 | 메서드 · 실제 GenRank API v2 경로 |
|---|---|
| 분류별 활성 질문 | `GET https://www.genrank.com/api/v2/categories/{key}/questions?language=ko&limit=50` |
| 질문별 6개 AI 응답 | `GET https://www.genrank.com/api/v2/questions/results?language=ko&slugs=...` |
| 분류별 브랜드 순위 | `GET https://www.genrank.com/api/v2/categories/{key}/rankings?language=ko&limit=100` |
| 경쟁 브랜드 검색 | `GET https://www.genrank.com/api/v2/entities/search?language=ko&q=...` (`POST /api/compare` 프록시) |
| 브랜드 인용 출처 상세 | `GET https://www.genrank.com/api/v2/entities/{id}/overview?language=ko` |

## 로컬 실행 및 검증

```bash
npm ci
cp .env.example .env   # GENRANK_API_KEY 설정 (미설정 시 체험용 샘플 데이터로 동작)
npm test               # 단위 테스트 10/10
npm run typecheck      # TypeScript strict 검사
npm run build && npm start   # http://127.0.0.1:3217/
```
