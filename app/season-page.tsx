import { ArrowLeft, ArrowRight, CalendarDays, ExternalLink, MessageSquareQuote, Sparkles } from "lucide-react";
import { Logo } from "./visuals";
import { sourceURL, brandURL, themes, seasons, departments, type ThemeMeta } from "../lib/catalog";
import { sample } from "../lib/sample";
import { readAPI } from "../lib/server";
import { type Leader } from "../lib/shop";

type QuestionItem = { text: string; slug?: string };

export async function SeasonPage({ theme }: { theme: ThemeMeta }) {
  let rows: { name: string; slug: string; rank: number; prev?: number | null; note: string }[] = [];
  let questions: QuestionItem[] = [];
  let week = sample.week;
  let failed = false;

  if (process.env.GENRANK_API_KEY?.trim()) {
    try {
      const [rankData, qData] = await Promise.all([
        readAPI<{ week_start: string; rankings: Leader[] }>(
          "categories/" + theme.key + "/rankings?language=ko&limit=5"
        ),
        readAPI<{ questions: { slug: string; text: string; status: string }[] }>(
          "categories/" + theme.key + "/questions?language=ko&limit=6"
        ).catch(() => ({ questions: [] })),
      ]);
      rows = rankData.rankings
        .filter((r) => r.name && r.slug && r.rank > 0 && r.rank <= 5)
        .sort((a, b) => a.rank - b.rank)
        .map((r) => ({
          name: r.name,
          slug: r.slug,
          rank: r.rank,
          prev: r.previous_rank,
          note:
            theme.brandNotes[r.name]?.note ??
            (r.previous_rank != null && r.previous_rank !== r.rank
              ? `전주 ${r.previous_rank}위에서 ${r.rank}위로 변동`
              : `${theme.title} 분류 이번 주 상위 언급 브랜드`),
        }));
      week = rankData.week_start || week;
      questions = qData.questions
        .filter((q) => q.status === "active" && q.text)
        .slice(0, 3)
        .map((q) => ({ text: q.text, slug: q.slug }));
      if (!rows.length) failed = true;
    } catch {
      failed = true;
    }
  }

  const live = rows.length > 0;
  if (!live) {
    rows = theme.examples.map((name, i) => {
      const meta = theme.brandNotes[name];
      return {
        name,
        slug: meta?.slug ?? name,
        rank: i + 1,
        note: meta?.note ?? `${theme.title} 시즌 참고 예시 브랜드`,
      };
    });
  }

  const liveQuestions = questions.length > 0;
  if (!liveQuestions) {
    questions = theme.sampleQuestions.map((text) => ({ text }));
  }

  const linkedSeasons = seasons.flatMap((s) =>
    s.themes
      .map((t, i) =>
        t.key === theme.key
          ? {
              month: s.month,
              eventIndex: i,
              occasion: i ? s.event : s.name,
              keywords: s.keywords,
            }
          : null
      )
      .filter((x): x is NonNullable<typeof x> => x !== null)
  );

  const otherThemes = Object.values(themes);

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
            <a className="btn" href="/">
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
                {live ? "API 실측" : failed ? "연결 지연 · 체험 예시" : "체험용 예시"}
              </span>
              {week} 시작 주 ·{" "}
              <a href={sourceURL(theme.key)} target="_blank" rel="noreferrer">
                출처: GenRank.com ↗
              </a>
            </div>
            <h1>{theme.title} 추천 브랜드</h1>
            <p className="seasonLead">
              2027년 마케팅 달력과 연계된 <strong>{theme.title}</strong> 시즌 참고 분류입니다.{" "}
              {live
                ? "GenRank 이번 주 실측 순위와 활성 질문을 함께 정리했습니다."
                : "API 키 설정 전 체험용 예시 브랜드·질문이며, 실제 순위는 GenRank 원문에서 확인할 수 있습니다."}
            </p>
            {linkedSeasons.length > 0 && (
              <div className="seasonBadges" aria-label="연계 시즌 일정">
                <span className="seasonBadgeLabel">
                  <CalendarDays size={14} />
                  연계 시즌
                </span>
                {linkedSeasons.map((item) => (
                  <span className="seasonPill" key={item.month + "-" + item.eventIndex}>
                    {item.month}월 {item.occasion}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="actions">
            <a className="btn solid" href={sourceURL(theme.key)} target="_blank" rel="noreferrer">
              GenRank 원문 보기
              <ExternalLink size={15} />
            </a>
          </div>
        </div>

        <div className="seasonGrid">
          <section className="paper seasonCard">
            <div className="line sectionHead">
              <div>
                <h2>행사 전에 살펴볼 브랜드</h2>
                <p>
                  {live
                    ? `${week} 시작 주 · GenRank.com 분류 상위 ${rows.length}개`
                    : "체험용 대표 브랜드 예시 3곳 · 실측 순위가 아닙니다"}
                </p>
              </div>
              <a className="cardSource" href={sourceURL(theme.key)} target="_blank" rel="noreferrer">
                출처: GenRank.com ↗
              </a>
            </div>

            <ol className="brandRankList">
              {rows.map((r) => (
                <li className="brandRankRow" key={r.rank + "-" + r.name}>
                  <span className={r.rank === 1 ? "rankBadge top" : "rankBadge"}>{r.rank}</span>
                  <div className="brandRankInfo">
                    <div className="brandRankHead">
                      <strong>{r.name}</strong>
                      <span className={live ? "tag" : "tag amber"}>
                        {live ? r.rank + "위" : "예시"}
                      </span>
                      {live && r.prev != null && r.prev !== r.rank && (
                        <small className="rank">
                          {r.prev}위 → {r.rank}위
                        </small>
                      )}
                    </div>
                    <p>{r.note}</p>
                  </div>
                  <div className="brandRankLinks">
                    <a
                      className="btn miniBtn"
                      href={"/brand/" + encodeURIComponent(r.slug) + "?theme=" + encodeURIComponent(theme.key)}
                    >
                      상세 보기
                      <ArrowRight size={14} />
                    </a>
                    <a
                      className="cardSource"
                      href={live ? brandURL(r.slug) : sourceURL(theme.key)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      GenRank ↗
                    </a>
                  </div>
                </li>
              ))}
            </ol>

            <div className="seasonCardFoot">
              <div className="themeSwitchLabel">
                <Sparkles size={14} />
                다른 시즌 참고 분류 보기
              </div>
              <div className="themeChips">
                {otherThemes.map((t) => (
                  <a
                    key={t.key}
                    href={"/category/" + t.key}
                    className={t.key === theme.key ? "themeChip active" : "themeChip"}
                    aria-current={t.key === theme.key ? "page" : undefined}
                  >
                    {t.title}
                  </a>
                ))}
              </div>
            </div>
          </section>

          <aside className="seasonAside">
            <section className="impact seasonQuestions">
              <div className="line">
                <h2>이 시즌에 AI가 자주 받는 질문</h2>
                <span className="darkTag">{liveQuestions ? "실측 질문" : "질문 예시"}</span>
              </div>
              <p>
                {liveQuestions
                  ? `${theme.title} 분류에서 수집된 활성 질문 상위 ${questions.length}건입니다.`
                  : `실제 API 연동 전 참고용으로 정리한 ${theme.title} 대표 질문 예시입니다.`}
              </p>
              <ol className="questionList">
                {questions.map((q, idx) => (
                  <li key={idx}>
                    <span className="qNum">Q{idx + 1}</span>
                    <div>
                      <p className="qText">
                        <MessageSquareQuote size={14} />
                        {q.text}
                      </p>
                      <a
                        className="sourceLight"
                        href={
                          q.slug
                            ? "https://www.genrank.com/ko-kr/q/" + encodeURIComponent(q.slug)
                            : sourceURL(theme.key)
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        {q.slug ? "GenRank 질문 원문 ↗" : "출처: GenRank.com ↗"}
                      </a>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="footnote">
                {week} 시작 주 기준 ·{" "}
                <a className="sourceLight" href={sourceURL(theme.key)} target="_blank" rel="noreferrer">
                  출처: GenRank.com ({theme.title}) ↗
                </a>
              </div>
            </section>

            <section className="paper seasonCard">
              <div className="line sectionHead">
                <div>
                  <h2>2027 행사별 진열판 바로가기</h2>
                  <p>
                    {theme.title}은 시즌 참고용 분류입니다. 실제 품절·대체 재고 리허설은 아래 가전
                    진열판에서 바로 실행하세요.
                  </p>
                </div>
              </div>
              <div className="monthCardList">
                {linkedSeasons.map((item) => (
                  <div className="monthCard" key={item.month + "-" + item.eventIndex}>
                    <div className="monthCardHead">
                      <span className="monthNum">{item.month}월</span>
                      <strong>{item.occasion}</strong>
                    </div>
                    <p className="monthKeywords">{item.keywords}</p>
                    <div className="monthActions">
                      {departments.map((d) => (
                        <a
                          className="btn miniBtn"
                          key={d.key}
                          href={`/category/${d.key}?month=${item.month}&event=${item.eventIndex}`}
                        >
                          {d.title}
                          <ArrowRight size={14} />
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>

        <footer className="line">
          <span>
            이 페이지는 2027년 마케팅 달력과 연계된 시즌 참고 분류입니다. 쇼핑몰 진열은 바뀌지
            않습니다.
          </span>
          <a href={sourceURL(theme.key)} target="_blank" rel="noreferrer">
            출처: GenRank.com ↗
          </a>
        </footer>
      </main>
    </>
  );
}
