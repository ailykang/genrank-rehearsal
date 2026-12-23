import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SeasonPage } from "../../season-page";
import { departments, themes } from "../../../lib/catalog";
import { load } from "../../../lib/server";
import { getExternalContext } from "../../../lib/external-context.server";
import Rehearsal from "../../rehearsal";

type Props = { params: Promise<{ key: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { key } = await params;
  const path = "/category/" + encodeURIComponent(key);
  const ref = Object.values(themes).find((t) => t.key === key);
  if (ref) {
    const title = ref.title + " 행사별 추천 브랜드 | 품절 리허설";
    const description =
      "2027년 행사에 맞춰 " + ref.title + " 분류에서 AI가 자주 언급하는 브랜드를 확인하세요.";
    return {
      title,
      description,
      alternates: { canonical: path },
      openGraph: {
        title,
        description,
        url: path,
        type: "website",
        images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "품절 리허설 진열 순서 가이드" }],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: ["/opengraph-image"],
      },
    };
  }
  const dept = departments.find((d) => d.key === key);
  if (!dept) notFound();
  const title = dept.title + " 월별 진열 순서 | 품절 리허설";
  const description =
    dept.title +
    " 재고로 이번 달 진열 순서와 품절 시 대체 상품을 확인하고 경쟁 브랜드의 인용 출처를 비교하세요.";
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      type: "website",
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "품절 리허설 진열 순서 가이드" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/opengraph-image"],
    },
  };
}

export const dynamic = "force-dynamic";

export default async function Category({ params }: Props) {
  const { key } = await params;
  const ref = Object.values(themes).find((t) => t.key === key);
  if (ref) return <SeasonPage theme={ref} />;
  if (!departments.some((d) => d.key === key)) notFound();
  const [data, external] = await Promise.all([load(key), getExternalContext()]);
  return <Rehearsal key={key} data={data} dept={key} external={external} />;
}
