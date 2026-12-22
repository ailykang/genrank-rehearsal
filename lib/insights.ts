import { type Guide, nameOf } from "./planner";
import { normal, type Answer, type Reading } from "./shop";

export function questionSlug(ans: Pick<Answer, "slug" | "question">): string {
  return ans.slug?.trim() || normal(ans.question).slice(0, 64);
}

export type OutageQuestionItem = {
  slug: string;
  genrankSlug: string;
  question: string;
  lostAnswers: number;
  savedAnswers: number;
  saved: boolean;
};

export type OutageRehearsalSummary = {
  week: string;
  mode: Reading["mode"];
  totalAnswers: number;
  totalQuestions: number;
  targetLabel: string;
  replacementLabel: string | null;
  brokenQuestionCount: number;
  savedQuestionCount: number;
  unrecoveredQuestionCount: number;
  lostAnswerCount: number;
  savedAnswerCount: number;
  headline: string;
  basisLine: string;
  items: OutageQuestionItem[];
};

/**
 * Computes real GenRank question-level Before -> After outage impact for the currently
 * selected out-of-stock products and their replacement candidates.
 */
export function analyzeOutageQuestions(g: Guide, data: Reading): OutageRehearsalSummary {
  const totalAnswers = data.answers.length;
  const totalQuestions = new Set(data.answers.map((a) => a.slug || a.question)).size;

  const targetNames = g.targets.map((p) => nameOf(p));
  const targetLabel =
    targetNames.length <= 1
      ? targetNames[0] || "주력 상품"
      : `${targetNames[0]} 외 ${targetNames.length - 1}개`;

  const pickedRows = g.rows.filter((r) => r.active && r.pick);
  const replacementNames = pickedRows.map((r) => nameOf(r.pick!));
  const replacementLabel =
    replacementNames.length === 0
      ? null
      : replacementNames.length === 1
      ? replacementNames[0]
      : `${replacementNames[0]} 외 ${replacementNames.length - 1}개`;

  const byQuestion = new Map<string, OutageQuestionItem>();
  for (const idx of g.gaps) {
    const ans = data.answers[idx];
    if (!ans) continue;
    const slug = questionSlug(ans);
    const prev = byQuestion.get(slug) ?? {
      slug,
      genrankSlug: ans.slug || "",
      question: ans.question,
      lostAnswers: 0,
      savedAnswers: 0,
      saved: false,
    };
    prev.lostAnswers += 1;
    if (g.after.answers.has(idx)) {
      prev.savedAnswers += 1;
    }
    prev.saved = prev.savedAnswers > 0;
    byQuestion.set(slug, prev);
  }

  // If no questions break on the active selection, surface the top covered questions so user still sees clickable question routes
  let items = [...byQuestion.values()].sort(
    (a, b) => b.lostAnswers - a.lostAnswers || Number(b.saved) - Number(a.saved)
  );
  const brokenQuestionCount = items.length;
  const savedQuestionCount = items.filter((i) => i.saved).length;
  const unrecoveredQuestionCount = brokenQuestionCount - savedQuestionCount;
  const lostAnswerCount = g.gaps.length;
  const savedAnswerCount = g.gaps.filter((idx) => g.after.answers.has(idx)).length;

  if (items.length === 0 && totalAnswers > 0) {
    const fallbackMap = new Map<string, OutageQuestionItem>();
    for (const ans of data.answers) {
      const slug = questionSlug(ans);
      const prev = fallbackMap.get(slug) ?? {
        slug,
        genrankSlug: ans.slug || "",
        question: ans.question,
        lostAnswers: 0,
        savedAnswers: 0,
        saved: true,
      };
      prev.savedAnswers += 1;
      fallbackMap.set(slug, prev);
    }
    items = [...fallbackMap.values()].slice(0, 4);
  }

  let headline = "이번 주 유효한 GenRank 질문 데이터가 아직 비어 있습니다.";
  if (totalAnswers > 0) {
    if (brokenQuestionCount === 0) {
      headline = `${targetLabel} 품절 시에도 남은 진열 상품이 전체 ${totalQuestions}개 실측 질문의 추천 노출을 그대로 방어합니다.`;
    } else if (replacementLabel && savedQuestionCount > 0) {
      headline = `${targetLabel} 품절 시 실제 AI 질문 ${totalQuestions}개 중 ${brokenQuestionCount}개(답변 ${lostAnswerCount}건)가 깨지며, ${replacementLabel}로 교체하면 ${savedQuestionCount}개 질문(답변 ${savedAnswerCount}건)을 즉시 지켜냅니다.`;
    } else {
      headline = `${targetLabel} 품절 시 실제 AI 질문 ${totalQuestions}개 중 ${brokenQuestionCount}개(답변 ${lostAnswerCount}건)의 추천 노출이 비게 됩니다 — 대체 재고 보강이 필요합니다.`;
    }
  }

  const basisLine = `${data.week} 시작 주 · GenRank 실측 질문 ${totalQuestions}개 · 유효 답변 ${totalAnswers}건 기준`;

  return {
    week: data.week,
    mode: data.mode,
    totalAnswers,
    totalQuestions,
    targetLabel,
    replacementLabel,
    brokenQuestionCount,
    savedQuestionCount,
    unrecoveredQuestionCount,
    lostAnswerCount,
    savedAnswerCount,
    headline,
    basisLine,
    items,
  };
}
