export default function Loading() {
  return (
    <main className="wrap" style={{ padding: "40px 0" }} aria-busy="true">
      <section className="paper loadingBar" role="status" aria-live="polite" style={{ padding: 24 }}>
        <span className="tag">불러오는 중</span>
        <p style={{ fontWeight: 700, color: "#172f34" }}>
          GenRank 최신 실측 질문과 순위를 불러오고 있습니다. 응답이 지연되고 있습니다…
        </p>
        <div className="skeletonWrap">
          <span className="skeletonBar" />
          <span className="skeletonBar short" />
          <span className="skeletonBar" />
        </div>
      </section>
    </main>
  );
}
