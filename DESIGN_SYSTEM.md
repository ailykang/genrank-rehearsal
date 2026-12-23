# 품절 리허설 디자인 시스템

2026년 12월 22일 · 프로덕션 기준 (`https://rehearsal.exito-com.co.kr`) · [화면 설계](STORYBOARD.md)

**진열 상품을 바꾸기 전에 가게 전체가 어떻게 달라지는지 보여준다.** 색과 크기는 상품의 진열 순서, 예상치 변화, 재고 상태를 읽는 데 쓴다. 보라·파랑 AI 템플릿 그라데이션, 장식용 이모지, 근거 없는 홍보 문구를 배제했다.

## 1. 색상 토큰 및 WCAG AA 명암비 검증 (`app/globals.css`)

| 토큰 / 역할 | 전경색 (Hex) | 배경색 (Hex) | 실측 명암비 | 적용 위치 |
|---|---|---|---|---|
| 기본 본문 / 제목 (`--ink`) | `#172F34` | `#FFFFFF` / `#F4F6F5` | **14.3 : 1** (AAA) | `body`, `h1`, `h2`, 상품명, 발견 헤드라인 |
| 보조 설명 (`--text`) | `#526568` | `#FFFFFF` / `#F4F6F5` | **6.1 : 1** (AA+) | 본문 설명, 메타, 푸터, 안내문 |
| 주 액션 버튼 (`--green`) | `#FFFFFF` | `#007560` | **5.6 : 1** (AA+) | `진열안 CSV`, `이 순서대로 바로 배치`, 링크 |
| 다크 요약 패널 (`--dark`) | `#FFFFFF` / `#86F0BC` / `#FFB997` | `#103B36` | **12.5 : 1** / **10.1 : 1** / **8.4 : 1** | `예상 AI 추천 유입 지수`, 활성 월 버튼 |
| 실측 사실 배지 (`.factBadge`) | `#FFFFFF` | `#0E4F42` | **9.4 : 1** (AAA) | `GenRank 실측 사실 · 근거` |
| 시뮬레이션 가정 배지 (`.simBadge`) | `#FFD2BA` | `#103B36` | **9.8 : 1** (AAA) | `품절 시뮬레이션 · 가정 수치` |
| 품절 경고 / 오류 (`--red`) | `#FFFFFF` / `#992C1C` | `#A53620` / `#FFEBE3` | **6.6 : 1** / **6.9 : 1** | `품절 취소`, API 오류·재시도 배너 |
| 키보드 포커스 링 (`:focus-visible`) | `#D57820` (`3px solid`, `offset: 3px`) | 전 배경 | 고대비 포커스 표시 | 모든 버튼·링크·입력창 |

## 2. 타이포그래피·여백·터치타깃 토큰 (데스크톱 1440px vs 모바일 390px)

글꼴은 로컬 번들 **Pretendard Variable** (`next/font/local`, `weight: 100 900`, `display: swap`, `word-break: keep-all`, `letter-spacing: -0.024em`, 수치 비교는 `font-variant-numeric: tabular-nums`)을 사용한다.

| 요소 | 데스크톱 (1440px) | 모바일 (390px · `@media (max-width: 720px)`) | 설계 의도 |
|---|---|---|---|
| 페이지 컨테이너 (`.wrap`) | `width: min(1200px, 92%)` | `width: 93%` (360px 이하 `96%`), 가로 넘침 `0px` | 좌우 14px 안전 여백 확보 |
| 상단 헤더 (`.nav`) | `min-height: 72px`, `gap: 44px`, 내비 표시 | `min-height: 59px`, `gap: 6px`, 내비 축약 | 첫 화면 핵심 영역 노출 극대화 |
| 히어로 `h1` / 리드 | `36px / 800 / lh 1.27`, 리드 `14.5px / lh 1.55` | `27px / 800 / lh 1.27`, 리드 `13.5px / lh 1.5` | 2줄 내 스캔 가능한 계층 |
| 재방문 바 (`.revisitBar`) | 1줄 가로 플렉스, 버튼 `min-height: 38px`, `padding: 6px 12px` | 1열 세로 스택, 버튼 **`width: 100%`, `min-height: 44px`** | 엄지 터치 영역 44px 준수 |
| 실측 발견 배너 (`.insightBanner`) | `padding: 16px 20px`, 제목 `17px`, 헤드라인 `15.5px` | `padding: 14px`, 제목 `16px`, 헤드라인 `14.5px` | 390px에서 1줄 근거 + 원문 링크 정돈 |
| 오늘 실측 발견 배너 (`.discoveryBar`, above the fold) | `margin: 14px 0 18px`, `padding: 16px 20px`, 헤드라인 `16.5px / 760`, 조건 칩 `12px` | `padding: 14px 13px`, 헤드라인 `15px`, 버튼 2개 `min-height: 44px` 한 줄 배치 | 390×844 첫 화면 안(실서버 `live` 캡처 y=369~731px, `orig_3` 패치 후 로컬 빌드 y=369~827px)에 발견·조건→우선 질문 2줄 + ‘지금 품절 시험’ 버튼 노출 |
| 조건→우선 질문 박스 (`.discoveryCond`) · 규칙 고지 (`.condRuleNote`) · 조건 우선 결과 행 (`.condItem`) | `padding: 8px 11px`, `border-radius: 9px`, `#0e3f37` on `#eaf6f0`, 좌측 `#007560` 4px 띠, `13.5px / 720` · `11.5px #4f6968` · 테두리 `#9ccbb9` · 배경 `#f4fbf7` | `.discoveryCond` `12.5px / padding 7px 9px`, `.condRuleNote` `11px` | 조건(날씨·공휴일) → 우선 질문군 → 끊기는 질문 인과를 첫 SSR HTML에서 2줄로 읽히게 하고 휴리스틱 규칙을 같은 배너에 고지 |
| 2027 달력 (`.months`) | 12열 1줄 (`min-height: 38px`), `padding: 12px 23px` | 6열 2줄 (`min-height: 33px`), 분류 `select` `width: 100%` | 12개월 한 손 탭 선택 |
| 진열판 워크스페이스 (`.workspace`) | 2단 그리드 (`2fr` : `minmax(350px, 1fr)`, `gap: 22px`), 상품 **3열** | 1단 세로 스택, 상단 **고정 요약 바(`.quick`)**, 상품 **2열** (`gap: 9px`) | 스크롤 중에도 품절·교체 수치 상시 확인 |
| 카드 표면 (`.paper`, `.impact`) | `border-radius: 18px`, `border: 1px solid #DBE3E2`, `padding: 24px` | `border-radius: 14px`, `padding: 15px 12px` | 390px 화면 밀도와 여백 균형 |
| 주요 액션 버튼 | `min-height: 42px`, `border-radius: 9px`, `padding: 0 16px` | **`min-height: 44px`** (`.hero .btn`, `.suggest .btn`, `.outline`, `.revisitBtn`, `.competition form .btn`) | Apple/WCAG 모바일 터치 타깃 기준 충족 |

## 3. UI 상태·접근성·자체 SVG 규칙

- **시맨틱·키보드 접근성**: 상품 토글(`aria-pressed`), 상태 안내(`role="status"`, `aria-live="polite"`), 오류(`role="alert"`), 모달(`<dialog>` + `Escape` 닫기). 각 상품 카드의 GenRank 원문 링크(`.productSourceLink`)는 `<button>` 외부 형제 `<a>`로 분리해 중첩 인터랙티브 요소 위반을 원천 차단했다.
- **로딩·빈 결과·오류 상태 UI**:
  - 느린 응답/로딩: `.skeletonWrap` 쉬머 스켈레톤 2줄 + `"출처와 인용 도메인을 불러오는 중입니다."`(지연 시 `"응답이 늦어지고 있습니다. 잠시만 기다려 주세요."`) / `.loadingBar`
  - 빈 결과: `"일치하는 브랜드가 없습니다. 영문·한글 공식 브랜드명으로 다시 검색해 보세요."` / `"이번 주 유효한 AI 응답이 비어 있습니다."`
  - API 오류(429·503·네트워크): 원인별 한국어 안내 문구 + **`[다시 시도]`** / **`[실측 다시 불러오기]`** 버튼
- **자체 제작 SVG**: 6개 AI 채널 아이콘([visuals.tsx](app/visuals.tsx))과 가전 일러스트([illustrations.tsx](app/illustrations.tsx))는 외부 이미지 요청 없이 인라인 SVG로 렌더링한다. `prefers-reduced-motion: reduce` 시 모든 전환 애니메이션을 비활성화한다.

## 4. 자동 검증 재현

- 단위 테스트: `npm test` (10/10 통과)
- 브라우저·접근성 자동 검증: Playwright로 `1440px` · `768px` · `390px` · `375px` 뷰포트에서 가로 넘침(`scrollWidth <= innerWidth`) 0px 및 `axe-core` WCAG 2.0/2.1/2.2 AA 위반 **0건** 확인.
- 실운영 390px 모바일 및 1440px 데스크톱 캡처는 [docs/screenshots](docs/screenshots)에 보관하고 [README.md](README.md)에 임베드한다.
