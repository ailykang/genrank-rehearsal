import { revalidateTag } from "next/cache";
import { departments } from "../../../lib/catalog";
import { weekStartKST } from "../../../lib/genrank";
import { kstToday } from "../../../lib/external-context";
import { clearLoadedWeek, load } from "../../../lib/server";

export const dynamic = "force-dynamic";

/**
 * 주간 갱신 점검용 읽기 전용 엔드포인트.
 * - GET /api/refresh-check            : 현재 측정 주와 캐시된 응답의 주차를 비교만 한다.
 * - GET /api/refresh-check?force=1    : GenRank 주간 캐시 태그와 메모리 캐시를 비운 뒤 다시 읽는다.
 *   (예: .github/workflows/refresh-check.yml 이 매주 일요일 00:10 KST에 호출)
 */
export async function GET(req: Request) {
  const force = new URL(req.url).searchParams.get("force") === "1";
  if (force) {
    try {
      revalidateTag("genrank-weekly", { expire: 0 });
      revalidateTag("genrank-detail", { expire: 0 });
      revalidateTag("external-context", { expire: 0 });
    } catch {
      // 태그를 비우지 못해도 아래에서 주차를 다시 확인한다.
    }
    clearLoadedWeek();
  }

  const expectedWeek = weekStartKST();
  const rows = await Promise.all(
    departments.map(async (d) => {
      try {
        const reading = await load(d.key);
        return {
          key: d.key,
          week: reading.week,
          mode: reading.mode,
          answers: reading.answers.length,
          newWeek: reading.mode === "live" && reading.week !== expectedWeek,
        };
      } catch (e) {
        return { key: d.key, error: e instanceof Error ? e.message : "조회 실패" };
      }
    })
  );

  return Response.json(
    {
      ok: true,
      checkedAt: new Date().toISOString(),
      todayKST: kstToday().iso,
      expectedWeek,
      force,
      departments: rows,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
