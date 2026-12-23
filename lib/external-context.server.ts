import "server-only";
import { unstable_cache } from "next/cache";
import {
  OPEN_METEO_SEOUL_URL,
  buildExternalContext,
  kstToday,
  normalizeOpenMeteo,
  type ExternalContext,
  type WeatherSnapshot,
} from "./external-context";

/** 날씨 캐시 유효 시간(초). 30분마다 Open-Meteo를 다시 조회한다. */
export const WEATHER_REVALIDATE_SECONDS = 1800;
/** 외부 조회 응답 제한 시간(ms). 느리면 기다리지 않고 '조회 지연'으로 표시한다. */
export const WEATHER_TIMEOUT_MS = 3500;

export async function fetchSeoulWeather(send: typeof fetch = fetch): Promise<WeatherSnapshot> {
  const attemptedAt = new Date().toISOString();
  try {
    const res = await send(OPEN_METEO_SEOUL_URL, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(WEATHER_TIMEOUT_MS),
    });
    if (!res.ok) {
      return { ok: false, source: "open-meteo", attemptedAt, reason: `HTTP ${res.status}`, days: [] };
    }
    const snapshot = normalizeOpenMeteo(await res.json(), new Date().toISOString());
    return snapshot.ok ? snapshot : { ...snapshot, attemptedAt };
  } catch (e) {
    const name = e instanceof Error ? e.name : "";
    const reason = name === "TimeoutError" || name === "AbortError" ? "timeout" : "network";
    return { ok: false, source: "open-meteo", attemptedAt, reason, days: [] };
  }
}

// unstable_cache 키에 KST 날짜(dayKey)를 넣어 날짜가 바뀌면 새로 조회하고,
// 같은 날에는 30분(WEATHER_REVALIDATE_SECONDS) 동안 저장된 응답을 쓴다.
const externalContextCached = unstable_cache(
  async (_dayKey: string): Promise<ExternalContext> => {
    const weather = await fetchSeoulWeather();
    return buildExternalContext({ now: Date.now(), weather });
  },
  ["external-context-v1"],
  { revalidate: WEATHER_REVALIDATE_SECONDS, tags: ["external-context"] }
);

export async function getExternalContext(): Promise<ExternalContext> {
  const today = kstToday();
  try {
    return await externalContextCached(today.iso);
  } catch {
    const attemptedAt = new Date().toISOString();
    return buildExternalContext({
      now: Date.now(),
      weather: { ok: false, source: "open-meteo", attemptedAt, reason: "cache", days: [] },
    });
  }
}
