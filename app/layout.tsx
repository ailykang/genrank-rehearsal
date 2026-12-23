import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const pretendard = localFont({
  src: "../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
  weight: "100 900",
  display: "swap",
});

const siteUrl = (process.env.SITE_URL || "https://rehearsal.exito-com.co.kr").replace(/\/+$/, "");
const siteTitle = "품절 리허설 | 이번 달 진열 순서 기획 가이드";
const siteDescription =
  "자사몰·스마트스토어 MD가 시즌 행사 전 주력 상품 품절에 대비해 오늘 서울 날씨·다음 공휴일 D-Day와 GenRank 실측 AI 추천 질문을 함께 보고 진열 순서·대체 재고를 3분 안에 시뮬레이션합니다.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: siteTitle,
  description: siteDescription,
  alternates: { canonical: "/" },
  openGraph: {
    title: siteTitle,
    description: siteDescription,
    url: "/",
    siteName: "품절 리허설",
    locale: "ko_KR",
    type: "website",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "품절 리허설 진열 순서 기획 가이드" }],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: ["/opengraph-image"],
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className={pretendard.className}>{children}</body>
    </html>
  );
}
