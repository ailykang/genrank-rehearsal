import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import {
  brandSlugs,
  brandURL,
  departments,
  catalog,
  themes,
  sourceURL,
  type ThemeMeta,
} from "../../../lib/catalog";
import { mockProfile, lookup, type Profile } from "../../../lib/brands";
import { load, readAPI } from "../../../lib/server";
import { sample } from "../../../lib/sample";
import { type Leader, type Reading } from "../../../lib/shop";
import { Sources } from "../../sources";
import { Logo } from "../../visuals";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ theme?: string; dept?: string }>;
};
export const dynamic = "force-dynamic";

type ResolvedBrand = {
  name: string;
  slug: string;
  entries: typeof departments;
  data: Reading;
  leader?: Leader;
  info: Profile | null;
  theme?: ThemeMeta;
  themeNote?: string;
};

function findThemeBrand(slug: string): { theme: ThemeMeta; name: string; note: string } | null {
  for (const theme of Object.values(themes)) {
    for (const [name, meta] of Object.entries(theme.brandNotes)) {
      if (meta.slug === slug || name === slug) {
        return { theme, name, note: meta.note };
      }
    }
  }
  return null;
}

async function resolveBrand({ params, searchParams }: Props): Promise<ResolvedBrand> {
  let slug: string;
  try {
    slug = decodeURIComponent((await params).slug).trim();
  } catch {
    notFound();
  }
  if (!slug || !/^[\p{L}\p{N}_.-]{1,80}$/u.test(slug) || slug === "." || slug === "..") {
    notFound();
  }

  const sp = searchParams ? await searchParams : undefined;
  const queryTheme = sp?.theme
    ? Object.values(themes).find((t) => t.key === sp.theme)
    : undefined;

  const knownName = Object.keys(brandSlugs).find((k) => brandSlugs[k] === slug);
  if (knownName) {
    const entries = departments.filter((d) =>
      catalog(d.key).reading.leaders?.some((e) => e.slug === slug)
    );
    if (!entries.length) notFound();
    const key = entries[0].key;
    const data = await load(key);
    const live = data.mode === "live";
    const leader = data.leaders?.find((l) => l.slug === slug);
    const info = live
      ? await lookup(knownName, key, readAPI, leader).catch(() => null)
      : mockProfile(knownName, key);
    return { name: knownName, slug, entries, data, leader, info, theme: queryTheme };
  }

  const themeMatch = findThemeBrand(slug);
  const activeTheme = queryTheme ?? themeMatch?.theme;

  if (process.env.GENRANK_API_KEY?.trim()) {
    if (activeTheme) {
      const rankData = await readAPI<{ week_start: string; rankings: Leader[] }>(
        "categories/" + activeTheme.key + "/rankings?language=ko&limit=5"
      ).catch(() => null);
      const leader = rankData?.rankings.find((l) => l.slug === slug);
      if (leader) {
        const info = await lookup(leader.name, activeTheme.key, readAPI, leader).catch(() => null);
        return {
          name: info?.name ?? leader.name,
          slug: leader.slug,
          entries: departments,
          data: {
            ...sample,
            mode: "live",
            week: rankData?.week_start || sample.week,
            leaders: rankData?.rankings,
          },
          leader,
          info,
          theme: activeTheme,
          themeNote:
            activeTheme.brandNotes[leader.name]?.note ??
            `${activeTheme.title} 분류 이번 주 ${leader.rank}위 브랜드`,
        };
      }
    }

    const loaded = await Promise.all(
      departments.map(async (d) => ({ dept: d, data: await load(d.key) }))
    );
    const matched = loaded.filter(
      ({ data }) => data.mode === "live" && data.leaders?.some((l) => l.slug === slug)
    );
    if (matched.length) {
      const primary = matched[0];
      const leader = primary.data.leaders!.find((l) => l.slug === slug)!;
      const info = await lookup(leader.name, primary.dept.key, readAPI, leader).catch(() => null);
      return {
        name: info?.name ?? leader.name,
        slug,
        entries: matched.map((m) => m.dept),
        data: primary.data,
        leader,
        info,
        theme: activeTheme,
        themeNote: themeMatch?.note,
      };
    }

    const primaryLive = loaded.find(({ data }) => data.mode === "live");
    if (primaryLive) {
      const direct = await lookup(themeMatch?.name ?? slug, primaryLive.dept.key, readAPI).catch(
        () => null
      );
      if (direct) {
        return {
          name: direct.name,
          slug: direct.slug || slug,
          entries: departments,
          data: primaryLive.data,
          info: direct,
          theme: activeTheme,
          themeNote: themeMatch?.note,
        };
      }
    }
  }

  if (themeMatch) {
    return {
      name: themeMatch.name,
      slug,
      entries: departments,
      data: sample,
      info: null,
      theme: themeMatch.theme,
      themeNote: themeMatch.note,
    };
  }

  notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { name, slug } = await resolveBrand(props);
  const path = "/brand/" + encodeURIComponent(slug);
  const title = name + " 추천 출처와 진열 가이드 | 품절 리허설";
  const description =
    name + " 관련 AI 답변이 인용한 도메인과 경쟁 브랜드 순위를 비교하고 품절에 대비하세요.";
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      type: "website",
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: "품절 리허설 진열 순서 가이드",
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

export default async function Brand(props: Props) {
  const { name, entries, slug, data, info, theme, themeNote } = await resolveBrand(props);
  const live = data.mode === "live";
  const externalUrl = live || !theme ? brandURL(slug) : sourceURL(theme.key);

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
            <a className="btn" href={theme ? "/category/" + theme.key : "/"}>
              <ArrowLeft size={16} />
              {theme ? theme.title + " 분류로" : "품절 리허설 진열판으로"}
            </a>
          </div>
        </div>
      </header>

      <main className="wrap seasonWrap">
        <div className="hero line seasonHero">
          <div>
            <div className="eyebrow">
              <span className={live ? "tag liveTag" : "tag"}>
                {live ? "API 실측" : data.mode === "fallback" ? "연결 지연 · 가상 데이터" : "가상 데이터"}
              </span>
              {data.week} 시작 주 · {theme ? theme.title : entries[0].title} ·{" "}
              <a href={externalUrl} target="_blank" rel="noreferrer">
                출처: GenRank.com ↗
              </a>
            </div>
            <h1>{name} 추천 출처</h1>
            {themeNote && <p className="seasonLead">{themeNote}</p>}
          </div>
          <div className="actions">
            <a className="btn solid" href={externalUrl} target="_blank" rel="noreferrer">
              GenRank 원문 보기
              <ExternalLink size={15} />
            </a>
          </div>
        </div>

        <div className="seasonGrid">
          <section className="paper seasonCard">
            <div className="line sectionHead">
              <div>
                <h2>AI가 함께 인용한 곳</h2>
                <p>
                  {live
                    ? `${data.week} 시작 주 실측 인용 도메인 및 크롤러 접근 정보`
                    : "가상 데이터 기준이며, 실제 API 키 연결 시 GenRank 실측 출처가 표시됩니다."}
                </p>
              </div>
              <a className="cardSource" href={externalUrl} target="_blank" rel="noreferrer">
                출처: GenRank.com ↗
              </a>
            </div>

            {info ? (
              <div style={{ marginTop: 14 }}>
                <Sources info={info} />
              </div>
            ) : theme ? (
              <div className="themeBrandFallback">
                <p>
                  <strong>{name}</strong>은 <strong>{theme.title}</strong> 시즌 분류의 추천
                  브랜드입니다.{" "}
                  {live
                    ? "인용 상세 호출이 일시 지연되어 요약만 표시 중이며, 아래 GenRank 원문에서 전체 출처를 확인할 수 있습니다."
                    : "서버에 GENRANK_API_KEY를 연결하면 실시간 인용 도메인과 순위 변동이 자동으로 채워집니다."}
                </p>
                <div className="monthActions" style={{ marginTop: 14 }}>
                  <a className="btn miniBtn" href={"/category/" + theme.key}>
                    {theme.title} 추천 브랜드 전체 보기
                    <ArrowRight size={14} />
                  </a>
                </div>
              </div>
            ) : (
              <p style={{ marginTop: 14 }}>이번 주 자료를 확인할 수 없습니다.</p>
            )}
          </section>

          <aside className="seasonAside">
            <section className="paper seasonCard">
              <div className="line sectionHead">
                <div>
                  <h2>이 브랜드의 진열 순서 살펴보기</h2>
                  <p>가전 진열판에서 월별 추천 순서와 품절 대체 상품을 바로 시험해 보세요.</p>
                </div>
              </div>
              <div className="monthActions" style={{ marginTop: 14 }}>
                {entries.map((d) => (
                  <a className="btn miniBtn" key={d.key} href={"/category/" + d.key}>
                    {d.title}
                    <ArrowRight size={14} />
                  </a>
                ))}
              </div>
            </section>
          </aside>
        </div>

        <footer className="line">
          <span>함께 인용한 출처만으로 AI 추천 이유를 단정할 수 없습니다.</span>
          <a href={externalUrl} target="_blank" rel="noreferrer">
            출처: GenRank.com ↗
          </a>
        </footer>
      </main>
    </>
  );
}
