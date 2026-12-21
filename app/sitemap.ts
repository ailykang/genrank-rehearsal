import type { MetadataRoute } from "next";
import { brandSlugs, departments, themes } from "../lib/catalog";
import { load } from "../lib/server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.SITE_URL || "http://127.0.0.1:3217").replace(/\/+$/, "");
  const now = new Date();
  const slugSet = new Set<string>(Object.values(brandSlugs));

  if (process.env.GENRANK_API_KEY?.trim()) {
    for (const d of departments) {
      const reading = await load(d.key).catch(() => null);
      if (reading?.mode === "live" && reading.leaders) {
        for (const leader of reading.leaders.slice(0, 30)) {
          if (leader.slug) slugSet.add(leader.slug);
        }
      }
    }
  }

  const urls: MetadataRoute.Sitemap = [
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
  ];

  return urls;
}
