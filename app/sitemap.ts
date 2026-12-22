import type { MetadataRoute } from "next";
import { brandSlugs, catalog, departments, themes } from "../lib/catalog";
import { load } from "../lib/server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.SITE_URL || "https://rehearsal.exito-com.co.kr").replace(/\/+$/, "");
  const now = new Date();
  const slugSet = new Set<string>(Object.values(brandSlugs));
  const questionSlugs = new Set<string>();

  for (const d of departments) {
    for (const ans of catalog(d.key).reading.answers) {
      if (ans.slug) questionSlugs.add(ans.slug);
    }
    const reading = await load(d.key).catch(() => null);
    if (reading?.mode === "live") {
      for (const leader of reading.leaders?.slice(0, 30) ?? []) {
        if (leader.slug) slugSet.add(leader.slug);
      }
      for (const ans of reading.answers) {
        if (ans.slug) questionSlugs.add(ans.slug);
      }
    }
  }

  return [
    { url: base + "/", lastModified: now, changeFrequency: "weekly", priority: 1 },
    ...departments.map((d) => ({
      url: base + "/category/" + encodeURIComponent(d.key),
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...Object.values(themes).map((t) => ({
      url: base + "/category/" + encodeURIComponent(t.key),
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...[...slugSet].map((slug) => ({
      url: base + "/brand/" + encodeURIComponent(slug),
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...[...questionSlugs].map((slug) => ({
      url: base + "/question/" + encodeURIComponent(slug),
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
