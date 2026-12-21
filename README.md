# 품절 리허설

이번 달에 먼저 진열할 상품과 품절 시 바꿔 넣을 재고를 한 화면에서 비교하는 쇼핑몰 진열 기획 도구입니다. 청소기·로봇청소기와 공기청정기·냉난방 가전 두 분류를 지원하며, 2027년 마케팅 달력과 [GenRank.com](https://www.genrank.com/) AI 추천 데이터를 결합해 **클릭 한 방 배치·품절 대체·임시저장·CSV 다운로드**까지 바로 이어집니다.

- **Live Service**: https://rehearsal.exito-com.co.kr
- **Demo Video**: https://youtu.be/z2fwor58o1Y

[사용법과 화면 설계](STORYBOARD.md) · [디자인 시스템](DESIGN_SYSTEM.md)

## 화면 미리보기

| 데스크톱 메인 (1440px) | 품절·교체·경쟁 비교 상태 (1440px) | 모바일 화면 (375px) |
|---|---|---|
| ![메인 화면](docs/screenshots/main-1440.png) | ![품절 교체 및 비교 화면](docs/screenshots/changed-1440.png) | ![모바일 화면](docs/screenshots/main-375.png) |

## 로컬 실행

Node.js 24 환경에서 처음 설치할 때 `npm ci`, 개발할 때 `npm run dev`, 로컬 시연판은 `npm run build` 후 `npm start`를 사용합니다. `127.0.0.1`의 `3217`번 포트를 사용합니다. 개발과 시연을 동시에 실행하지 마세요. 빌드 경로는 `.showcase`입니다. 서버 재시작 전 현재 프로세스가 이 프로젝트 소유인지 확인하세요.

```bash
npm ci
cp .env.example .env   # GENRANK_API_KEY 설정 (미설정 시 체험용 샘플 데이터로 동작)
npm run build
npm start              # http://127.0.0.1:3217/
```

## 1분 시연

1. 3월, 청소기·로봇청소기를 선택합니다. 이전 안이 열리면 초기화합니다. 첫 제안은 LG전자 코드제로 A5입니다. 추천 순서로 배치해 본 뒤 되돌립니다.
2. 로보락 S10 MaxV Ultra를 가상 품절로 선택합니다. 평소 대비 현재 +8.3%, 품절 시 −8%, 교체 시 +1.7%를 비교합니다. 이 수치는 샘플과 수요 증가 가정 20%로 계산한 시연 값입니다.
3. 손님 질문을 열어 빠지는 답변을 확인하고 에코백스 T50S로 교체합니다. 임시저장과 CSV 다운로드를 해봅니다.
4. 경쟁 브랜드 비교에 ‘다이슨, 드리미’를 넣고 각각 어디를 인용했는지 살펴봅니다.

## 사용 API 및 라우트 경로

### GenRank 외부 API (서버 전용, `Authorization: Bearer $GENRANK_API_KEY`)

| 용도 | 메서드 · 경로 | 캐시 및 갱신 정책 |
|---|---|---|
| 분류별 활성 질문 조회 | `GET https://www.genrank.com/api/v2/categories/{key}/questions?language=ko&limit=50` | KST 일요일 주간 갱신 + `unstable_cache` (6시간 재검증) |
| 질문별 6개 AI 응답 일괄 조회 | `GET https://www.genrank.com/api/v2/questions/results?language=ko&slugs=...` | 위와 동일 (실패 시 5분 쿨다운 후 재시도) |
| 분류별 브랜드 순위 조회 | `GET https://www.genrank.com/api/v2/categories/{key}/rankings?language=ko&limit=100` | 위와 동일 (시즌 참고 테마 8개 분류는 `limit=5`) |
| 경쟁 브랜드 검색 | `GET https://www.genrank.com/api/v2/entities/search?language=ko&q=...` | 요청 시 온디맨드 조회 · `unstable_cache` 1시간 |
| 브랜드 인용 출처·크롤러 상세 | `GET https://www.genrank.com/api/v2/entities/{id}/overview?language=ko` | 요청 시 온디맨드 조회 · `unstable_cache` 1시간 |

### 내부 API 및 검색 노출(SEO) 라우트

| 경로 | 역할 |
|---|---|
| `POST /api/compare` | 경쟁 브랜드 출처 조회 서버 프록시 (Origin/`x-forwarded-host` 검증, 2KB 바디 제한, 분당 7회 제한, 브라우저 키 비노출) |
| `/`, `/category/[key]` | SSR 기반 메인 및 분류별·시즌 테마별 고유 URL (`products-home-vacuums`, `products-home-air` + 8개 시즌 테마) |
| `/brand/[slug]` | SSR 기반 브랜드별 인용 출처 상세 페이지 (등록 브랜드 + 실측 API 신규 브랜드 슬러그 지원) |
| `/robots.txt`, `/sitemap.xml`, `/opengraph-image` | 검색 크롤러 허용, 동적 사이트맵, OpenGraph 공유 이미지 자동 생성 |

## 데이터와 범위

- 출처: [GenRank.com 청소기](https://www.genrank.com/ko-kr/c/products-home-vacuums) · [공기 가전](https://www.genrank.com/ko-kr/c/products-home-air) · [공식 API 명세](https://www.genrank.com/api/v2/docs.md).
- [키 발급](https://www.genrank.com/api-key) 후 이 프로젝트의 `.env`에 `GENRANK_API_KEY`를 직접 설정하고 서버를 재시작합니다. 브라우저, 채팅, 녹화 및 저장소에는 키를 남기지 마세요. 설정 전에는 예시 질문과 가상 답변, 순위, 도메인으로 동작합니다. 실측을 켜도 샘플 재고와 수요 증가 가정은 그대로입니다.
- 현재 점수는 AI가 언급한 브랜드·상품과 우리 진열품이 얼마나 겹치는지를 보여 주는 예상 지수입니다. 방문자 수, 매출, 가게 언급 횟수를 측정하지 않습니다. 계절과 위치에 따른 수치는 시연을 위한 가정입니다. [계산 방법](STORYBOARD.md)을 참고하세요.
- CSV는 UTF-8, 1MB 이하, 2~500행입니다. SKU, 브랜드, 상품명, 유형, 가격, 재고, 진열 열을 사용합니다. 재고가 있는 Y와 N이 각각 한 개 이상 필요합니다. 유형은 로봇·무선·물걸레·침구·핸디 또는 공기청정기·선풍기·제습기·가습기·난방기입니다. 두 분류를 섞지 마세요. 재고와 진열안은 브라우저 로컬 저장소에 남습니다. 실제 쇼핑몰에 쓰지 않습니다.
- ‘초기화’는 현재 안을 샘플로 돌아가게 합니다. 이름을 붙여 저장한 안은 저장함에서 별도로 삭제할 수 있습니다. 시연판의 ‘진열안 CSV’는 결과 보고용입니다. ‘재고 CSV 업로드’에서는 샘플 재고 양식을 사용하세요.

## 검증과 공개 전 확인

`npm test`, `npm run typecheck`, `npm run build`로 검사합니다. 체험 서버를 켜고 `npm run test:ui`로 Chrome에서 실제 조작과 WCAG AA 접근성을 확인합니다. 테스트는 새 브라우저 환경의 가상 재고만 사용합니다. `QA_URL`로 검증 주소를 지정할 수 있습니다.

검색용 HTML은 서버에서 만들며 분류와 브랜드에 고유 주소 및 `canonical`·`openGraph` 메타를 제공합니다. 공개할 때 `SITE_URL`을 최종 공개 주소로 지정한 뒤 다시 빌드합니다. 인증된 API 응답과 주차, 브랜드 링크, 실제 공개 주소의 크롤링·공유 미리보기는 제출 전 확인해야 합니다.

Pretendard 글꼴, Lucide 아이콘, 자체 제작 상품·채널 구분 그림을 사용했습니다.
