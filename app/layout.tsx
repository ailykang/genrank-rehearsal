import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const pretendard = localFont({
  src: "../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
  weight: "100 900",
  display: "swap",
});

const siteUrl = (process.env.SITE_URL || "http://127.0.0.1:3217").replace(/\/+$/, "");
const siteTitle = "품절 리허설 | 이번 달 진열 순서 기획 가이드";
const siteDescription =
  "기획전 품절 상황을 미리 시험하고, AI 추천 질문에 맞는 대체 재고 상품을 찾아 진열 변경안을 저장하세요.";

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
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className={pretendard.className}>{children}</body>
    </html>
  );
}
