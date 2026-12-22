"use client";
import { RefreshCw, ArrowLeft } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="wrap" style={{ padding: "56px 0" }}>
      <section className="paper" style={{ padding: 28, maxWidth: 640, margin: "0 auto" }} role="alert">
        <span className="tag amber">일시적 오류</span>
        <h1 style={{ marginTop: 12, fontSize: 24 }}>화면을 불러오는 중 문제가 발생했습니다</h1>
        <p style={{ marginTop: 10 }}>
          GenRank API 연결이 일시적으로 지연(429 한도 초과)되었거나 네트워크 연결이 불안정할 수
          있습니다. 잠시 뒤 다시 시도해 주세요.
        </p>
        {error?.message && (
          <p style={{ marginTop: 8, fontSize: 13 }}>상세 상태: {error.message}</p>
        )}
        <div className="actions" style={{ marginTop: 18 }}>
          <button className="btn solid" onClick={() => reset()}>
            <RefreshCw size={16} />
            다시 시도
          </button>
          <a className="btn" href="/">
            <ArrowLeft size={16} />
            메인 진열판으로
          </a>
        </div>
      </section>
    </main>
  );
}
