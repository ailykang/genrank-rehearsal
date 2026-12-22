import { aliasTerms, normal, type Reading } from "./shop";

export type ModelSplitRow = {
  brand: string;
  slug?: string;
  rank: number;
  totalAnswers: number;
  sharePct: number;
  byModel: Record<string, number>;
  activeModels: string[];
  missingModels: string[];
};

export type LiveInsightSummary = {
  week: string;
  mode: Reading["mode"];
  totalAnswers: number;
  uniqueQuestions: number;
  models: string[];
  headline: string;
  detail: string;
  divergenceHeadline: string;
  divergentBrands: ModelSplitRow[];
  matrix: ModelSplitRow[];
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
 * Computes strictly factual insights directly from GenRank API answers & rankings
 * (zero simulation assumptions mixed in).
 */
export function analyzeReading(data: Reading): LiveInsightSummary {
  const models = Array.from(new Set(data.answers.map((a) => a.model))).filter(Boolean);
  const totalAnswers = data.answers.length;
  const uniqueQuestions = new Set(data.answers.map((a) => a.slug || a.question)).size;

  // Build candidate top brands from leaders (fallback to frequency if leaders missing)
  let topBrands: { name: string; slug?: string; rank: number }[] = (data.leaders ?? [])
    .slice(0, 6)
    .map((l) => ({ name: l.name, slug: l.slug, rank: l.rank }));

  if (!topBrands.length && totalAnswers > 0) {
    const counts = new Map<string, number>();
    for (const ans of data.answers) {
      for (const n of new Set(ans.names)) {
        counts.set(n, (counts.get(n) ?? 0) + 1);
      }
    }
    topBrands = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name], i) => ({ name, rank: i + 1 }));
  }

  const matrix: ModelSplitRow[] = topBrands.map((b) => {
    const byModel: Record<string, number> = {};
    for (const m of models) byModel[m] = 0;

    let hitCount = 0;
    for (const ans of data.answers) {
      if (matchesBrand(ans.names, b.name)) {
        hitCount++;
        byModel[ans.model] = (byModel[ans.model] ?? 0) + 1;
      }
    }
    const activeModels = models.filter((m) => (byModel[m] ?? 0) > 0);
    const missingModels = models.filter((m) => (byModel[m] ?? 0) === 0);
    const sharePct = totalAnswers > 0 ? Math.round((hitCount / totalAnswers) * 1000) / 10 : 0;

    return {
      brand: b.name,
      slug: b.slug,
      rank: b.rank,
      totalAnswers: hitCount,
      sharePct,
      byModel,
      activeModels,
      missingModels,
    };
  });

  // Sort copy by actual mention count for factual lead gap
  const byMentions = matrix.slice().sort((a, b) => b.totalAnswers - a.totalAnswers || a.rank - b.rank);
  const first = byMentions[0];
  const second = byMentions[1];
  const divergentBrands = matrix.filter(
    (r) => r.activeModels.length > 0 && r.missingModels.length > 0
  );

  let headline = "유효한 AI 응답 데이터가 아직 집계되지 않았습니다.";
  let detail = `${data.week} 시작 주 기준 응답 ${totalAnswers}건`;

  if (first && totalAnswers > 0) {
    if (second) {
      const gap = first.totalAnswers - second.totalAnswers;
      const gapPct = Math.round((first.sharePct - second.sharePct) * 10) / 10;
      headline =
        gap > 0
          ? `${first.brand}가 유효 답변 ${totalAnswers}건 중 ${first.totalAnswers}건(${first.sharePct}%)에서 언급돼, ${second.brand}(${second.totalAnswers}건·${second.sharePct}%)보다 ${gap}건(+${gapPct}%p) 앞섭니다.`
          : `${first.brand}와 ${second.brand}가 유효 답변 ${totalAnswers}건 중 나란히 ${first.totalAnswers}건(${first.sharePct}%)에서 언급됐습니다.`;
    } else {
      headline = `${first.brand}가 유효 답변 ${totalAnswers}건 중 ${first.totalAnswers}건(${first.sharePct}%)에서 언급됐습니다.`;
    }

    const splitNote = divergentBrands.length
      ? `상위 ${matrix.length}개 브랜드 중 ${divergentBrands.length}개는 ${models.length}개 AI 사이에서 추천·미언급이 갈립니다.`
      : `상위 ${matrix.length}개 브랜드가 ${models.length}개 AI 전반에서 고르게 언급됩니다.`;
    detail = `${data.week} 시작 주 · 질문 ${uniqueQuestions}개 · 유효 답변 ${totalAnswers}건 · ${models.length}개 AI 교차 집계 · ${splitNote}`;
  }

  let divergenceHeadline = `${models.length}개 AI 전체에서 언급 분포가 고릅니다.`;
  if (divergentBrands.length > 0) {
    const sampleRow = divergentBrands
      .slice()
      .sort((a, b) => b.totalAnswers - a.totalAnswers)[0];
    const topModel = sampleRow.activeModels
      .slice()
      .sort((a, b) => (sampleRow.byModel[b] ?? 0) - (sampleRow.byModel[a] ?? 0))[0];
    divergenceHeadline = `예: ${sampleRow.brand}는 ${topModel}(${sampleRow.byModel[topModel]}건) 등 ${sampleRow.activeModels.length}개 AI는 추천하지만, ${sampleRow.missingModels[0]} 등 ${sampleRow.missingModels.length}개 AI에서는 0건(미언급)입니다.`;
  }

  return {
    week: data.week,
    mode: data.mode,
    totalAnswers,
    uniqueQuestions,
    models,
    headline,
    detail,
    divergenceHeadline,
    divergentBrands,
    matrix,
  };
}
