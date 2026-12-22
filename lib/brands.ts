import { aliasTerms, normal, type Leader } from "./shop";
import { brandSlugs, catalog } from "./catalog";

type Overview = {
  entity: {
    name: string;
    slug: string;
    site?: {
      host: string;
      reading?: { crawlers?: Record<string, string> };
      links?: { linking_domains: number; top?: { domain: string }[] };
      cited_pages?: { week: string; list: { url: string; answers: number }[] };
    };
  };
  categories: { key: string; rank: number; mentions_4w?:number }[];
  sources: { domain: string; answers: number; surfaces: number }[];
  partial?: string[];
  runs?: { week_start: string; status: string; scope?:string; language?:string }[];
};

export function profile(data: Overview, key: string) {
  const { entity, sources } = data;
  const site = entity.site;
  const category = data.categories?.find(c=>c.key===key);
  const completed=(data.runs??[]).filter(r=>r.status==="completed"&&(!r.scope||r.scope==="national")&&(!r.language||r.language==="ko")).map(r=>r.week_start).sort().at(-1);
  return {
    name: entity.name,
    slug: entity.slug,
    rank: data.categories?.find((c) => c.key === key)?.rank ?? null,
    sources: (sources ?? []).slice(0, 4),
    allSources: sources??[],
    sourcesComplete:Array.isArray(sources)&&!data.partial?.some(p=>String(p).includes("source")),
    mentions4w:category?.mentions_4w??null,
    host: site?.host,
    crawlers: site?.reading?.crawlers,
    links: site?.links?.linking_domains,
    linkNames: (site?.links?.top ?? []).slice(0, 3).map((l) => l.domain).filter(Boolean),
    pageWeek: site?.cited_pages?.week,
    pages: (site?.cited_pages?.list ?? [])
      .filter((p) => {
        try {
          return new URL(p.url).protocol === "https:";
        } catch {
          return false;
        }
      })
      .slice(0, 2),
    partial: !!data.partial?.length,
    week: completed,
  };
}

export type Profile = ReturnType<typeof profile>;

export function mockProfile(q: string, key: string) {
  const names = Object.keys(brandSlugs);
  const terms = aliasTerms(q);
  const name = names.find((n) =>
    [n, brandSlugs[n], brandSlugs[n].replace(/-2$/, "")].some((s) => terms.has(normal(s)))
  );
  if (!name) return null;
  const i = names.indexOf(name);
  const cat = catalog(key).reading;
  return profile(
    {
      entity: {
        name,
        slug: brandSlugs[name],
        site: {
          host: "brand.example",
          reading: {
            crawlers: { gptbot: "open", googlebot: "open", claudebot: i % 2 ? "partial" : "open" },
          },
          links: {
            linking_domains: 145 + i * 12,
            top: [{ domain: "catalog.example" }, { domain: "store.example" }],
          },
          cited_pages: {
            week: cat.week,
            list: [{ url: "https://review.example/guide/" + (i + 1), answers: 5 }],
          },
        },
      },
      categories: cat.leaders!.filter((l) => l.name === name).map((l) => ({ key, rank: l.rank })),
      runs: [{ status: "completed", week_start: cat.week }],
      sources: Array.from({ length: 3 }, (_, j) => ({
        domain: ["review.example", "shop.example", "blog.example", "news.example", "guide.example"][
          (i + j) % 5
        ],
        answers: 17 - i - j * 2,
        surfaces: 4 - j,
      })),
    },
    key
  );
}

type SearchEntity = {
  name: string;
  slug: string;
  id: string;
  aliases?: string[];
  categories?: { key: string }[];
};
type Reader = <T>(url: string) => Promise<T>;

export function matchLeader(q: string, leaders?: Leader[]) {
  if (!leaders?.length) return undefined;
  const terms = aliasTerms(q);
  return leaders.find(
    (l) =>
      terms.has(normal(l.name)) ||
      terms.has(normal(l.slug)) ||
      terms.has(normal(l.slug.replace(/-2$/, "")))
  );
}

export async function lookup(q: string, key: string, read: Reader, leader?: Leader, strict=false) {
  let id = leader?.id;
  if (!id) {
    const result = await read<{ entities: SearchEntity[] }>(
      "entities/search?language=ko&q=" + encodeURIComponent(q)
    );
    const terms = aliasTerms(q);
    const list = result.entities ?? [];
    const hit =
      list.find(
        (n) =>
          terms.has(normal(n.name)) ||
          terms.has(normal(n.slug)) ||
          n.aliases?.some((a) => terms.has(normal(a)))
      ) ||
      (strict ? undefined : list.find((n) => n.categories?.some((c) => c.key === key)) ||
      list[0]);
    if (!hit) return null;
    id = hit.id;
  }
  if (!id || !/^[\p{L}\p{N}_.-]+$/u.test(id) || id === "." || id === "..") throw Error("id");
  return profile(
    await read<Overview>("entities/" + encodeURIComponent(id) + "/overview?language=ko"),
    key
  );
}
