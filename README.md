# 품절 리허설

**자사몰·스마트스토어 MD가 다음 달 시즌 행사 2주 전 밤 — 주력 상품 재고가 바닥났다는 알림을 보고 당장 뭘 맨 앞에 올릴지 3분 안에 정할 때** 쓰는 쇼핑몰 진열 기획 도구입니다. 청소기·로봇청소기와 공기청정기·냉난방 가전 두 분류(및 8개 시즌 테마 분류)를 지원하며, 2027년 마케팅 달력과 [GenRank.com](https://www.genrank.com/) 6개 AI 추천 실측 데이터를 결합해 **실측 핵심 발견 · 6개 AI 교차 분화 맵 · 클릭 한 방 배치 · 품절 대체 · 임시저장/재점검 기준일 · 결과 링크 공유 · CSV 다운로드**까지 한 화면에서 이어집니다.

- **Live Service**: https://rehearsal.exito-com.co.kr
- **Demo Video**: https://youtu.be/z2fwor58o1Y

[사용법과 화면 설계](STORYBOARD.md) · [디자인 시스템](DESIGN_SYSTEM.md)

## 화면 미리보기 (데스크톱 1440px · 모바일 390px 실측 캡처)

### 데스크톱 (1440px · `API 실측`)

| 메인 첫 화면 (타깃 · 재방문 바 · 실측 핵심 발견) | 6개 AI 교차 분화 맵 · 경쟁 브랜드 출처 비교 |
|---|---|
| ![데스크톱 메인 화면](docs/screenshots/main-1440.png) | ![데스크톱 AI 교차 분화 및 경쟁 비교 화면](docs/screenshots/changed-1440.png) |

### 모바일 (390px · `API 실측` · 가로 넘침 0px · WCAG AA 0위반)

| 390px 메인 상단 · 실측 발견 | 390px 6개 AI 교차 분화 맵 | 390px 시즌 테마 페이지 |
|---|---|---|
| ![모바일 390px 메인 상단](docs/screenshots/mobile-390-main.png) | ![모바일 390px 6개 AI 분화 맵](docs/screenshots/mobile-390-insights.png) | ![모바일 390px 시즌 테마 페이지](docs/screenshots/mobile-390-season.png) |

## 실측 데이터(근거) vs 품절 시뮬레이션(가정) 구분

화면과 코드에서 **GenRank API 실측 사실**과 **진열 시뮬레이션 가정 수치**를 명확한 라벨과 별도 모듈(`lib/insights.ts` vs `lib/planner.ts`)로 분리했습니다.

| 영역 | UI 배지 | 데이터 성격 | 산출 근거 |
|---|---|---|---|
| **실측 데이터에서 찾은 핵심 발견** | `GenRank 실측 사실 · 근거` | 100% 실측 사실 (가정 없음) | 선택한 분류의 유효 AI 답변 전체에서 1~2위 브랜드 언급 건수·점유율 격차, 측정 주차·질문 수·원본 출처 링크를 동적 집계 |
| **6개 AI 교차 분화 맵** | `GenRank 실측 교차 집계` | 100% 실측 사실 (가정 없음) | 6개 AI(`Claude`, `Gemini`, `GPT`, `Google AI Overviews`, `Naver AI Briefing`, `Naver AI Tab`)별 상위 브랜드 언급 건수와 `추천 vs 미언급` 편차를 교차 집계 |
| **경쟁 브랜드 인용 출처** | `API 실측` | 100% 실측 사실 | GenRank 엔티티 검색·오버뷰 API의 실제 인용 도메인(`youtube.com`, `blog.naver.com`, `nosearch.com` 등)과 크롤러 상태 |
| **예상 AI 추천 유입 지수 · 추천 순서** | `품절 시뮬레이션 · 가정 수치` | 시뮬레이션 가정치 | 위 실측 답변·순위에 진열 위치 가중치(`1 / (1 + 0.12 × i)`)와 시즌 수요 증가 가정(`+0~50%`)을 적용한 비교용 지수 (실제 방문자 수·매출 아님) |

## 사용 중인 실제 GenRank API v2 경로 및 보안

- **API 키 비노출 원칙**: `GENRANK_API_KEY`는 서버 환경변수(`.env` / Vercel Environment Variables)로만 주입되며, **Git 저장소에 커밋되지 않고 브라우저 클라이언트·네트워크 응답·URL 쿼리에 절대 노출되지 않습니다.**
- **서버 전용 인증 헤더**: 모든 GenRank API v2 호출은 서버 모듈(`lib/genrank.ts`, `lib/server.ts`)과 프록시 라우트(`app/api/compare/route.ts`)에서만 `Authorization: Bearer $GENRANK_API_KEY`로 요청합니다.

| 용도 | 메서드 · 실제 GenRank API v2 경로 | 캐시 및 오류 대응 |
|---|---|---|
| 분류별 활성 질문 조회 | `GET https://www.genrank.com/api/v2/categories/{key}/questions?language=ko&limit=50` | KST 일요일 주간 갱신 + `unstable_cache` (6시간) · 429 재시도 백오프 |
| 질문별 6개 AI 응답 일괄 조회 | `GET https://www.genrank.com/api/v2/questions/results?language=ko&slugs=...` | 위와 동일 · 지연/장애 시 체험 폴백 + `[실측 다시 불러오기]` 재시도 버튼 |
| 분류별 브랜드 순위 조회 | `GET https://www.genrank.com/api/v2/categories/{key}/rankings?language=ko&limit=100` | 위와 동일 (시즌 참고 테마 8개 분류는 `limit=5`) |
| 경쟁 브랜드 검색 | `GET https://www.genrank.com/api/v2/entities/search?language=ko&q=...` | `POST /api/compare` 프록시 경유 · `unstable_cache` 1시간 · 로딩 스켈레톤/429 안내/재시도 UI |
| 브랜드 인용 출처·크롤러 상세 | `GET https://www.genrank.com/api/v2/entities/{id}/overview?language=ko` | 위와 동일 · HTTPS 외 URL 차단 |

### 내부 API 및 검색 노출(SEO) 라우트

| 경로 | 역할 |
|---|---|
| `POST /api/compare` | 경쟁 브랜드 출처 조회 서버 프록시 (`Origin`/`x-forwarded-host` 검증, 2KB 바디 제한, 분당 7회 제한) |
| `/`, `/category/[key]` | SSR 기반 메인 및 분류별·8개 시즌 테마별 고유 URL (`generateMetadata` 고유 title·description·canonical·OG) |
| `/brand/[slug]` | SSR 기반 브랜드별 인용 출처 상세 페이지 (`generateMetadata` 고유 title·description·canonical·OG) |
| `/robots.txt`, `/sitemap.xml`, `/opengraph-image` | 검색 크롤러 허용, 동적 사이트맵, OpenGraph 공유 이미지 자동 생성 |

## 로컬 실행

Node.js 24 환경에서 처음 설치할 때 `npm ci`, 개발할 때 `npm run dev`, 로컬 시연판은 `npm run build` 후 `npm start`를 사용합니다. `127.0.0.1`의 `3217`번 포트를 사용합니다.

```bash
npm ci
cp .env.example .env   # GENRANK_API_KEY 설정 (미설정 시 체험용 샘플 데이터로 동작)
npm run build
npm start              # http://127.0.0.1:3217/
```

## 1분 시연

1. 첫 화면 상단에서 **실측 데이터에서 찾은 핵심 발견** 배너와 **재방문 바(임시저장 이어보기 · 다음 달 1일 재점검 기준일 · 결과 링크 공유)**를 확인합니다.
2. 3월(신학기·봄맞이), 청소기·로봇청소기를 선택하고 **[이 순서대로 바로 배치]**로 추천 순서를 반영한 뒤 되돌리기로 비교합니다.
3. 1번 상품을 **가상 품절**로 누르고, 우측 대체 추천 카드의 **[이 상품으로 바로 교체]**를 눌러 유입 회복을 확인합니다.
4. 하단 **6개 AI 교차 분화 맵**에서 AI별 추천·미언급 편차를 보고, **경쟁 브랜드 비교**에 `다이슨, 삼성전자`를 입력해 실제 인용 도메인을 확인합니다.

## 검증

- **단위 테스트**: `npm test` (10/10 통과 — 품절 회복, 64조합 중복 방지, CSV 보안, API 필터·캐시, 12개월 진열, 실측 핵심 발견·6개 AI 분화 집계, 공유 링크 복원)
- **타입 검사 & 빌드**: `npm run typecheck`, `npm run build`
- **브라우저·접근성 검증**: Playwright 기반 1440px / 768px / 390px / 375px 가로 넘침 0px, `axe-core` WCAG 2.0/2.1/2.2 AA 위반 0건, 4개 주요 경로 고유 SEO 메타 확인

Pretendard 글꼴, Lucide 아이콘, 자체 제작 상품·채널 구분 그림을 사용했습니다.
