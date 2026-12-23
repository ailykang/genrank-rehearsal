import "server-only";
import { unstable_cache } from "next/cache";
import { catalog, departments } from "./catalog";
import { requestData, dataLoader, weekStartKST } from "./genrank";

/**
 * GenRank 응답 캐시 · 주간 갱신 정책
 *
 * 1) 분류별 원데이터(fetchCategoryCached): unstable_cache에 저장한다.
 *    - 캐시 키에 현재 측정 주 시작일(weekKey, 일요일 00:00 KST)을 넣는다.
 *      → 새 주차가 시작되면 키가 달라져 자동으로 새로 조회한다. (새 측정 주 감지)
 *    - revalidate 21,600초(6시간) + tag "genrank-weekly": 같은 주 안에서도 최대 6시간 안에 갱신되고,
 *      /api/refresh-check?force=1 로 즉시 비울 수 있다.
 * 2) 요청 공유(dataLoader, lib/genrank.ts): 같은 서버의 동시 요청은 하나로 합치고,
 *    응답 week_start가 이번 주면 다음 일요일 00:00 KST까지, 다르면 6시간 뒤 재조회한다.
 * 3) 브랜드 상세(readAPI): unstable_cache(1시간, tag "genrank-detail") + 메모리 캐시(1시간)
 *    + 분당 7회 속도 제한. 실패하면 캐시에서 지워 다음 요청이 다시 시도한다.
 */
export const WEEKLY_REVALIDATE_SECONDS = 21600;
export const DETAIL_REVALIDATE_SECONDS = 3600;
export const DETAIL_TTL_MS = 3600000;
export const DETAIL_RATE_LIMIT_PER_MINUTE = 7;

const fetchCategoryCached = unstable_cache(
  async (key: string, weekKey: string) => {
    const token = process.env.GENRANK_API_KEY?.trim();
    if (!token) throw Error("키 없음");
    // weekKey는 캐시 키에만 쓰인다. 새 측정 주가 시작되면 다른 키가 되어 다시 조회한다.
    void weekKey;
    return requestData(token, fetch, key);
  },
  ["genrank-category-reading-v1"],
  { revalidate: WEEKLY_REVALIDATE_SECONDS, tags: ["genrank-weekly"] }
);

const loaders = new Map(
  departments.map(({ key }) => [
    key,
    dataLoader(
      () => fetchCategoryCached(key, weekStartKST()),
      Date.now,
      catalog(key).reading
    ),
  ])
);

export function load(key: string) {
  const get = loaders.get(key);
  if (!get) throw Error("분류를 찾을 수 없습니다.");
  return get(process.env.GENRANK_API_KEY);
}

/** 저장된 주간 응답을 비운다. 다음 load() 요청이 GenRank를 다시 조회한다. */
export function clearLoadedWeek() {
  for (const get of loaders.values()) get.clear();
}

const cache = new Map<string, { expires: number; response: Promise<unknown> }>();
let requests: number[] = [];

const fetchDetailCached = unstable_cache(
  async (path: string) => {
    const token = process.env.GENRANK_API_KEY?.trim();
    if (!token) throw Error("키 없음");
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch("https://www.genrank.com/api/v2/" + path, {
        headers: { Authorization: "Bearer " + token },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (res.status === 429 && attempt === 0) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      if (!res.ok) throw Error("조회 지연");
      return res.json();
    }
    throw Error("조회 지연");
  },
  ["genrank-api-detail-v1"],
  { revalidate: DETAIL_REVALIDATE_SECONDS, tags: ["genrank-detail"] }
);

export async function readAPI<T>(path: string): Promise<T> {
  const now = Date.now();
  const token = process.env.GENRANK_API_KEY?.trim();
  if (!token) throw Error("키 없음");
  const prior = cache.get(path);
  if (prior && prior.expires > now) return prior.response as Promise<T>;
  requests = requests.filter((t) => now - t < 60000);
  if (requests.length >= DETAIL_RATE_LIMIT_PER_MINUTE) throw Error("잠시 후 다시 시도하세요.");
  requests.push(now);
  if (cache.size > 150) cache.delete(cache.keys().next().value!);
  const response = fetchDetailCached(path) as Promise<T>;
  cache.set(path, { expires: now + DETAIL_TTL_MS, response });
  try {
    return await response;
  } catch (e) {
    cache.delete(path);
    throw e;
  }
}
