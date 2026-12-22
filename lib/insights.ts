import { aliasTerms, normal, type Reading } from "./shop";

export type BrandMentionStat = {
  brand: string;
  slug?: string;
  rank: number;
  totalAnswers: number;
  sharePct: number;
};

export type MissedQuestionExample = {
  question: string;
  slug: string;
  modelCount: number;
};

export type LiveInsightSummary = {
  week: string;
  mode: Reading["mode"];
  totalAnswers: number;
  uniqueQuestions: number;
  headline: string;
  subfact: string;
  basisLine: string;
  primaryBrand?: BrandMentionStat;
  secondaryBrand?: BrandMentionStat;
  missedQuestion?: MissedQuestionExample;
  topBrandCoveragePct: number;
  topTwoAnswerCount: number;
};

function matchesBrand(answerNames: string[], brandName: string): boolean {
  const targetTerms = aliasTerms(brandName);
  return answerNames.some((raw) => {
    const n = normal(raw);
    if (targetTerms.has(n)) return true;
    for (const t of targetTerms) {
      if (t.length >= 2 && (n.startsWith(t) || t.startsWith(n))) return true;
    }
    return false;
  });
}

/**
 * Extracts high-signal, non-obvious factual findings strictly from GenRank API answers & rankings
 * (zero simulation assumptions mixed in).
 */
export function analyzeReading(data: Reading): LiveInsightSummary {
  const totalAnswers = data.answers.length;
  const uniqueQuestions = new Set(data.answers.map((a) => a.slug || a.question)).size;

  let rankedBrands: { name: string; slug?: string; rank: number }[] = (data.leaders ?? [])
    .slice(0, 8)
    .map((l) => ({ name: l.name, slug: l.slug, rank: l.rank }));

  if (!rankedBrands.length && totalAnswers > 0) {
    const counts = new Map<string, number>();
    for (const ans of data.answers) {
      for (const n of new Set(ans.names)) counts.set(n, (counts.get(n) ?? 0) + 1);
    }
    rankedBrands = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name], i) => ({ name, rank: i + 1 }));
  }

  const stats: BrandMentionStat[] = rankedBrands.map((b) => {
    let hit = 0;
    for (const ans of data.answers) {
      if (matchesBrand(ans.names, b.name)) hit++;
    }
    return {
      brand: b.name,
      slug: b.slug,
      rank: b.rank,
      totalAnswers: hit,
      sharePct: totalAnswers > 0 ? Math.round((hit / totalAnswers) * 1000) / 10 : 0,
    };
  });

  const rankOne = stats.find((s) => s.rank === 1) ?? stats[0];
  const byMentions = stats.slice().sort((a, b) => b.totalAnswers - a.totalAnswers || a.rank - b.rank);
  const topMentioned = byMentions[0];
  const secondMentioned = byMentions[1];
  const midPeer = byMentions[Math.min(4, byMentions.length - 1)];

  // How many distinct answers contain either of the top 2 most-mentioned brands (concentration risk)
  const topTwo = [topMentioned, secondMentioned].filter(Boolean) as BrandMentionStat[];
  let topTwoAnswerCount = 0;
  if (topTwo.length > 0) {
    for (const ans of data.answers) {
      if (topTwo.some((b) => matchesBrand(ans.names, b.brand))) topTwoAnswerCount++;
    }
  }
  const topBrandCoveragePct =
    totalAnswers > 0 ? Math.round((topTwoAnswerCount / totalAnswers) * 1000) / 10 : 0;

  // Find an actual question where rank #1 brand is completely absent (0 mentions across AI models)
  let missedQuestion: MissedQuestionExample | undefined;
  let missedQuestionTotal = 0;
  if (rankOne && totalAnswers > 0) {
    const byQuestion = new Map<string, { question: string; slug: string; answers: typeof data.answers }>();
    for (const ans of data.answers) {
      const k = ans.slug || ans.question;
      const bucket = byQuestion.get(k) ?? { question: ans.question, slug: ans.slug, answers: [] };
      bucket.answers.push(ans);
      byQuestion.set(k, bucket);
    }
    const missedList: MissedQuestionExample[] = [];
    for (const q of byQuestion.values()) {
      const hasRankOne = q.answers.some((a) => matchesBrand(a.names, rankOne.brand));
      if (!hasRankOne && q.answers.length > 0) {
        missedList.push({ question: q.question, slug: q.slug, modelCount: q.answers.length });
      }
    }
    missedList.sort((a, b) => b.modelCount - a.modelCount);
    missedQuestionTotal = missedList.length;
    missedQuestion = missedList[0];
  }

  let headline = "이번 주 유효한 GenRank AI 응답이 아직 집계되지 않았습니다.";
  let subfact = "잠시 뒤 새로고침하거나 GenRank 원문 카테고리에서 최신 주차 데이터를 확인하세요.";

  if (totalAnswers > 0 && rankOne && topMentioned) {
    // Case A (Surprising rank-vs-mention inversion): a lower-ranked brand beats Rank #1 in actual AI mentions
    if (topMentioned.rank > rankOne.rank && topMentioned.totalAnswers > rankOne.totalAnswers) {
      const ratio =
        rankOne.totalAnswers > 0
          ? (topMentioned.totalAnswers / rankOne.totalAnswers).toFixed(1)
          : null;
      const diffPct = Math.round((topMentioned.sharePct - rankOne.sharePct) * 10) / 10;
      headline = `순위 역전 실측: 종합 ${topMentioned.rank}위 ${topMentioned.brand}(${topMentioned.totalAnswers}/${totalAnswers}건·${topMentioned.sharePct}%)가 1위 ${rankOne.brand}(${rankOne.totalAnswers}/${totalAnswers}건·${rankOne.sharePct}%)보다 실제 AI 답변에서 ${ratio ? ratio + "배" : "+" + diffPct + "%p"} 더 자주 추천됩니다.`;
    } else if (midPeer && midPeer.brand !== topMentioned.brand && topMentioned.totalAnswers > midPeer.totalAnswers) {
      // Case B: Sharp concentration & multiple gap vs mid-tier brand
      const mult =
        midPeer.totalAnswers > 0
          ? (topMentioned.totalAnswers / midPeer.totalAnswers).toFixed(1)
          : null;
      headline = `상위 2개 브랜드(${topTwo.map((b) => b.brand).join("·")})가 전체 유효 답변 ${totalAnswers}건 중 ${topTwoAnswerCount}건(${topBrandCoveragePct}%)에 집중돼 있으며, ${topMentioned.brand}는 ${midPeer.rank}위 ${midPeer.brand}보다 ${mult ? mult + "배" : (topMentioned.totalAnswers - midPeer.totalAnswers) + "건"} 더 많이 언급됩니다.`;
    } else {
      headline = `상위 2개 브랜드(${topTwo.map((b) => b.brand).join("·")})가 전체 유효 답변 ${totalAnswers}건 중 ${topTwoAnswerCount}건(${topBrandCoveragePct}%)을 점유해, 1개만 품절돼도 추천 답변 노출이 크게 흔들립니다.`;
    }

    if (missedQuestion) {
      subfact = `종합 1위 ${rankOne.brand}도 전체 ${uniqueQuestions}개 질문 중 ${missedQuestionTotal}개 질문(예: 「${missedQuestion.question}」)에서는 0건으로 빠집니다 — 단일 1위 상품만 앞세우면 해당 질문 유입을 놓칩니다.`;
    } else {
      subfact = `상위 2개 브랜드(${topTwo.map((b) => b.brand).join("·")})가 유효 답변의 ${topBrandCoveragePct}%(${topTwoAnswerCount}/${totalAnswers}건)를 차지해 품절 전 대체 진열 준비가 필수입니다.`;
    }
  }

  const basisLine = `${data.week} 시작 주 · 질문 ${uniqueQuestions}개 · 유효 답변 ${totalAnswers}건 기준 (분모=${totalAnswers}건)`;

  return {
    week: data.week,
    mode: data.mode,
    totalAnswers,
    uniqueQuestions,
    headline,
    subfact,
    basisLine,
    primaryBrand: topMentioned,
    secondaryBrand: rankOne && topMentioned && rankOne.brand !== topMentioned.brand ? rankOne : secondMentioned,
    missedQuestion,
    topBrandCoveragePct,
    topTwoAnswerCount,
  };
}
