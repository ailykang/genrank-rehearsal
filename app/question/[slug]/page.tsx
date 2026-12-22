import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink, MessageSquareQuote } from "lucide-react";
import { brandSlugs, brandURL, catalog, departments, sourceURL } from "../../../lib/catalog";
import { questionSlug } from "../../../lib/insights";
import { load } from "../../../lib/server";
import { aliasTerms, coverage, normal, type Product, type Reading } from "../../../lib/shop";
import { Channel, Logo } from "../../visuals";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ dept?: string }>;
};

export const dynamic = "force-dynamic";

type ResolvedQuestion = {
  slug: string;
  text: string;
  dept: string;
  deptTitle: string;
  data: Reading;
  responses: { model: string; names: string[] }[];
  matchedProducts: Product[];
  allQuestions: { slug: string; text: string }[];
};

function genrankBrandHref(brandName: string, data: Reading, dept: string) {
  const terms = aliasTerms(brandName);
  const leader = data.leaders?.find((l) => {
    const n = normal(l.name);
    if (terms.has(n)) return true;
    for (const t of terms) if (t.length >= 2 && (n.startsWith(t) || t.startsWith(n))) return true;
    return false;
  });
  if (leader?.slug) return brandURL(leader.slug);
  const known = brandSlugs[brandName];
  return known ? brandURL(known) : sourceURL(dept);
}

async function resolveQuestion({ params, searchParams }: Props): Promise<ResolvedQuestion> {
  let slug: string;
  try {
    slug = decodeURIComponent((await params).slug).trim();
  } catch {
    notFound();
  }
  if (!slug || slug.length > 160 || slug === "." || slug === "..") notFound();

  const sp = searchParams ? await searchParams : undefined;
  const orderedDepts = sp?.dept
    ? [
        ...departments.filter((d) => d.key === sp.dept),
        ...departments.filter((d) => d.key !== sp.dept),
      ]
    : departments;

  for (const d of orderedDepts) {
    const data = await load(d.key);
    const hitAnswers = data.answers.filter((a) => questionSlug(a) === slug || a.slug === slug);
    if (hitAnswers.length > 0) {
      const text = hitAnswers[0].question;
      const stock = catalog(d.key).stock;
      const hitIdxSet = new Set(
        data.answers.map((a, idx) => (questionSlug(a) === slug || a.slug === slug ? idx : -1)).filter((i) => i >= 0)
      );
      const matchedProducts = stock.filter((p) =>
        coverage(p, data).some((idx) => hitIdxSet.has(idx))
      );
      const qMap = new Map<string, string>();
      for (const a of data.answers) {
        const s = questionSlug(a);
        if (s && !qMap.has(s)) qMap.set(s, a.question);
      }
      return {
        slug,
        text,
        dept: d.key,
        deptTitle: d.title,
        data,
        responses: hitAnswers.map((a) => ({ model: a.model, names: a.names })),
        matchedProducts,
        allQuestions: [...qMap.entries()].map(([s, t]) => ({ slug: s, text: t })),
      };
    }

    // Fallback check against sample catalog questions so sample slugs stay indexable
    const sampleData = catalog(d.key).reading;
    const sampleHits = sampleData.answers.filter((a) => questionSlug(a) === slug || a.slug === slug);
    if (sampleHits.length > 0) {
      const text = sampleHits[0].question;
      const stock = catalog(d.key).stock;
      const hitIdxSet = new Set(
        sampleData.answers.map((a, idx) => (questionSlug(a) === slug || a.slug === slug ? idx : -1)).filter((i) => i >= 0)
      );
      const matchedProducts = stock.filter((p) =>
        coverage(p, sampleData).some((idx) => hitIdxSet.has(idx))
      );
      const qMap = new Map<string, string>();
      for (const a of sampleData.answers) {
        const s = questionSlug(a);
        if (s && !qMap.has(s)) qMap.set(s, a.question);
      }
      return {
        slug,
        text,
        dept: d.key,
        deptTitle: d.title,
        data: sampleData,
        responses: sampleHits.map((a) => ({ model: a.model, names: a.names })),
        matchedProducts,
        allQuestions: [...qMap.entries()].map(([s, t]) => ({ slug: s, text: t })),
      };
    }
  }

  notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, text, deptTitle, responses } = await resolveQuestion(props);
  const path = "/question/" + encodeURIComponent(slug);
  const topNames = Array.from(new Set(responses.flatMap((r) => r.names))).slice(0, 3).join(" · ");
  const title = `「${text}」 AI 추천 품절 대응 | 품절 리허설`;
  const description = `${deptTitle} 질문 「${text}」에 대해 ${responses.length}개 AI가 추천한 브랜드(${topNames || "실측 목록"})와 품절 시 대체 재고 대응안을 확인하세요.`;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      type: "article",
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: `${text} — 품절 리허설`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/opengraph-image"],
    },
  };
}

export default async function QuestionPage(props: Props) {
  const { slug, text, dept, deptTitle, data, responses, matchedProducts, allQuestions } =
    await resolveQuestion(props);
  const live = data.mode === "live";
  const genrankQuestionUrl = "https://www.genrank.com/ko-kr/q/" + encodeURIComponent(slug);
  const displayMatches = matchedProducts.filter((p) => p.display);
  const reserveMatches = matchedProducts.filter((p) => !p.display);

  return (
    <>
      <header>
        <div className="wrap nav">
          <Logo />
          <nav>
            <a href={"/category/" + departments[0].key}>{departments[0].title}</a>
            <a href={"/category/" + departments[1].key}>{departments[1].title}</a>
          </nav>
          <div className="tools">
            <a className="btn" href={"/category/" + dept}>
              <ArrowLeft size={16} />
              품절 리허설 진열판으로
            </a>
          </div>
        </div>
      </header>

      <main className="wrap seasonWrap">
        <div className="hero line seasonHero">
          <div>
            <div className="eyebrow">
              <span className={live ? "tag liveTag" : "tag"}>
                {live ? "GenRank 실측 질문" : "체험용 질문 예시"}
              </span>
              {data.week} 시작 주 · {deptTitle} ·{" "}
              <a href={genrankQuestionUrl} target="_blank" rel="noreferrer">
                GenRank 질문 원문 ↗
              </a>
            </div>
            <h1>“{text}”</h1>
            <p className="seasonLead">
              이 질문에 응답한 <strong>{responses.length}개 AI 채널</strong>의 실제 추천 목록과,
              우리 가게 주력 상품이 품절됐을 때 이 질문의 추천 유입을 지켜줄 대체 재고를 함께
              확인합니다.
            </p>
          </div>
          <div className="actions">
            <a className="btn solid" href={genrankQuestionUrl} target="_blank" rel="noreferrer">
              GenRank 원문 보기
              <ExternalLink size={15} />
            </a>
          </div>
        </div>

        <div className="seasonGrid">
          <section className="paper seasonCard">
            <div className="line sectionHead">
              <div>
                <h2>AI 채널별 실제 추천 결과</h2>
                <p>
                  {data.week} 시작 주 · 유효 응답 {responses.length}건 · 각 브랜드에서 GenRank
                  원문으로 이동할 수 있습니다.
                </p>
              </div>
              <a className="cardSource" href={genrankQuestionUrl} target="_blank" rel="noreferrer">
                출처: GenRank.com ↗
              </a>
            </div>

            <ul className="brandRankList">
              {responses.map((res) => (
                <li className="qResponseRow" key={res.model}>
                  <Channel name={res.model} />
                  <div className="qEntityChips">
                    {res.names.map((entity) => (
                      <a
                        key={res.model + "-" + entity}
                        className="themeChip"
                        href={genrankBrandHref(entity, data, dept)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {entity} ↗
                      </a>
                    ))}
                  </div>
                </li>
              ))}
            </ul>

            <div className="seasonCardFoot">
              <div className="themeSwitchLabel">
                <MessageSquareQuote size={14} />
                {deptTitle} 분류의 다른 질문 보기
              </div>
              <div className="themeChips">
                {allQuestions.map((q) => (
                  <a
                    key={q.slug}
                    href={"/question/" + encodeURIComponent(q.slug) + "?dept=" + dept}
                    className={q.slug === slug ? "themeChip active" : "themeChip"}
                    aria-current={q.slug === slug ? "page" : undefined}
                  >
                    {q.text}
                  </a>
                ))}
              </div>
            </div>
          </section>

          <aside className="seasonAside">
            <section className="impact seasonQuestions">
              <div className="line">
                <h2>품절 시 이 질문 유입 방어 전략</h2>
                <span className="darkTag">
                  {reserveMatches.length > 0 ? "대체 방어 가능" : "대체 재고 보강 필요"}
                </span>
              </div>
              <p>
                현재 진열 상품 중 이 질문에 노출되는 상품은{" "}
                <strong>{displayMatches.length}개</strong>, 품절 시 바로 투입할 수 있는 대체 재고는{" "}
                <strong>{reserveMatches.length}개</strong>입니다.
              </p>

              <div className="qMatchGroup">
                <small className="qMatchLabel">현재 진열 대응 상품</small>
                {displayMatches.length > 0 ? (
                  <ul className="questionList">
                    {displayMatches.map((p) => (
                      <li key={p.sku}>
                        <span className="qNum">진열</span>
                        <div>
                          <p className="qText">
                            {p.brand} {p.model} ({p.price.toLocaleString("ko-KR")}원 · 재고{" "}
                            {p.stock}개)
                          </p>
                          <a
                            className="sourceLight"
                            href={genrankBrandHref(p.brand, data, dept)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            GenRank {p.brand} 원문 ↗
                          </a>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>현재 진열판에 직접 매칭되는 상품이 없습니다.</p>
                )}

                <small className="qMatchLabel">품절 시 투입 가능한 대체 재고</small>
                {reserveMatches.length > 0 ? (
                  <ul className="questionList">
                    {reserveMatches.map((p) => (
                      <li key={p.sku}>
                        <span className="qNum">대체</span>
                        <div>
                          <p className="qText">
                            {p.brand} {p.model} ({p.price.toLocaleString("ko-KR")}원 · 재고{" "}
                            {p.stock}개)
                          </p>
                          <a
                            className="sourceLight"
                            href={genrankBrandHref(p.brand, data, dept)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            GenRank {p.brand} 원문 ↗
                          </a>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>같은 유형의 대체 재고가 부족합니다. 재고 CSV에서 후보를 추가해 보세요.</p>
                )}
              </div>

              <div className="monthActions" style={{ marginTop: 16 }}>
                <a className="btn solid" href={"/category/" + dept}>
                  진열판에서 품절 리허설 돌리기
                  <ArrowRight size={15} />
                </a>
              </div>
            </section>
          </aside>
        </div>

        <footer className="line">
          <span>이 페이지는 GenRank 질문 원문과 샘플 재고 기준 품절 방어 참고 화면입니다.</span>
          <a href={genrankQuestionUrl} target="_blank" rel="noreferrer">
            출처: GenRank.com ↗
          </a>
        </footer>
      </main>
    </>
  );
}
