/**
 * 외부 실측 조건(Open-Meteo 서울 7일 예보 · 대한민국 법정 공휴일 달력)을
 * 품절 리허설 결과와 엮는 순수 함수 모음.
 *
 * - 날씨: 서버(lib/external-context.server.ts)가 Open-Meteo 응답을 정규화해 넘긴다.
 *   조회에 실패하면 실시간인 척하지 않고 ok:false + 기준 시각(attemptedAt)만 남긴다.
 * - 공휴일: 우주항공청 「2027년 월력요항」(2026-06-29)과 「2026년 월력요항」의
 *   관공서 공휴일(대체공휴일 포함)을 그대로 표로 적었다. 표에 없는 연도는
 *   양력 고정 공휴일만 계산하며, 음력 명절은 월력요항 확정 후 표에 추가한다.
 */
import { analyzeOutageQuestions, type OutageRehearsalSummary } from "./insights";
import { nameOf, type Guide } from "./planner";
import type { Reading } from "./shop";

export const OPEN_METEO_SEOUL_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=7";

export type WeatherDay = { date: string; tmin: number; tmax: number; precip: number | null };
export type WeatherSnapshot =
  | { ok: true; source: "open-meteo"; fetchedAt: string; timezone: string; days: WeatherDay[] }
  | { ok: false; source: "open-meteo"; attemptedAt: string; reason: string; days: [] };

export type HolidayKind = "공휴일" | "대체공휴일" | "선거일";
export type HolidayEntry = { date: string; name: string; kind: HolidayKind; shopping?: boolean; note?: string };
export type HolidayHit = {
  date: string;
  name: string;
  kind: HolidayKind;
  dday: number;
  weekday: string;
  shopping: boolean;
};

const WEEKDAYS = "일월화수목금토";

/** 2026 · 2027 관공서 공휴일 (한국천문연구원 월력요항 기준, 대체공휴일 포함). */
const HOLIDAY_TABLE: Record<number, HolidayEntry[]> = {
  2026: [
    { date: "2026-01-01", name: "신정", kind: "공휴일", shopping: true },
    { date: "2026-02-16", name: "설 연휴", kind: "공휴일", shopping: true },
    { date: "2026-02-17", name: "설날", kind: "공휴일", shopping: true },
    { date: "2026-02-18", name: "설 연휴", kind: "공휴일", shopping: true },
    { date: "2026-03-01", name: "삼일절", kind: "공휴일" },
    { date: "2026-03-02", name: "대체공휴일(삼일절)", kind: "대체공휴일" },
    { date: "2026-05-01", name: "노동절", kind: "공휴일", shopping: true },
    { date: "2026-05-05", name: "어린이날", kind: "공휴일", shopping: true },
    { date: "2026-05-24", name: "부처님오신날", kind: "공휴일" },
    { date: "2026-05-25", name: "대체공휴일(부처님오신날)", kind: "대체공휴일" },
    { date: "2026-06-03", name: "전국동시지방선거", kind: "선거일" },
    { date: "2026-06-06", name: "현충일", kind: "공휴일" },
    { date: "2026-07-17", name: "제헌절", kind: "공휴일" },
    { date: "2026-08-15", name: "광복절", kind: "공휴일" },
    { date: "2026-08-17", name: "대체공휴일(광복절)", kind: "대체공휴일" },
    { date: "2026-09-24", name: "추석 연휴", kind: "공휴일", shopping: true },
    { date: "2026-09-25", name: "추석", kind: "공휴일", shopping: true },
    { date: "2026-09-26", name: "추석 연휴", kind: "공휴일", shopping: true },
    { date: "2026-10-03", name: "개천절", kind: "공휴일" },
    { date: "2026-10-05", name: "대체공휴일(개천절)", kind: "대체공휴일" },
    { date: "2026-10-09", name: "한글날", kind: "공휴일" },
    { date: "2026-12-25", name: "크리스마스", kind: "공휴일", shopping: true },
  ],
  2027: [
    { date: "2027-01-01", name: "신정", kind: "공휴일", shopping: true },
    { date: "2027-02-06", name: "설 연휴", kind: "공휴일", shopping: true },
    { date: "2027-02-07", name: "설날", kind: "공휴일", shopping: true },
    { date: "2027-02-08", name: "설 연휴", kind: "공휴일", shopping: true },
    { date: "2027-02-09", name: "대체공휴일(설날)", kind: "대체공휴일", shopping: true },
    { date: "2027-03-01", name: "삼일절", kind: "공휴일" },
    { date: "2027-05-01", name: "노동절", kind: "공휴일", shopping: true },
    { date: "2027-05-03", name: "대체공휴일(노동절)", kind: "대체공휴일", shopping: true },
    { date: "2027-05-05", name: "어린이날", kind: "공휴일", shopping: true },
    { date: "2027-05-13", name: "부처님오신날", kind: "공휴일" },
    { date: "2027-06-06", name: "현충일", kind: "공휴일" },
    { date: "2027-07-17", name: "제헌절", kind: "공휴일" },
    { date: "2027-07-19", name: "대체공휴일(제헌절)", kind: "대체공휴일" },
    { date: "2027-08-15", name: "광복절", kind: "공휴일" },
    { date: "2027-08-16", name: "대체공휴일(광복절)", kind: "대체공휴일" },
    { date: "2027-09-14", name: "추석 연휴", kind: "공휴일", shopping: true },
    { date: "2027-09-15", name: "추석", kind: "공휴일", shopping: true },
    { date: "2027-09-16", name: "추석 연휴", kind: "공휴일", shopping: true },
    { date: "2027-10-03", name: "개천절", kind: "공휴일" },
    { date: "2027-10-04", name: "대체공휴일(개천절)", kind: "대체공휴일" },
    { date: "2027-10-09", name: "한글날", kind: "공휴일" },
    { date: "2027-10-11", name: "대체공휴일(한글날)", kind: "대체공휴일" },
    { date: "2027-12-25", name: "크리스마스", kind: "공휴일", shopping: true },
    { date: "2027-12-27", name: "대체공휴일(크리스마스)", kind: "대체공휴일", shopping: true },
  ],
};

const FIXED_SOLAR: [string, string, boolean][] = [
  ["01-01", "신정", true],
  ["03-01", "삼일절", false],
  ["05-01", "노동절", true],
  ["05-05", "어린이날", true],
  ["06-06", "현충일", false],
  ["07-17", "제헌절", false],
  ["08-15", "광복절", false],
  ["10-03", "개천절", false],
  ["10-09", "한글날", false],
  ["12-25", "크리스마스", true],
];

export function holidaysFor(year: number): HolidayEntry[] {
  const listed = HOLIDAY_TABLE[year];
  if (listed) return listed.map((h) => ({ ...h }));
  // 표에 없는 연도: 양력 고정 공휴일만 계산한다. 음력 명절(설·추석·부처님오신날)과
  // 대체공휴일은 해당 연도 월력요항이 발표되면 HOLIDAY_TABLE에 추가한다.
  return FIXED_SOLAR.map(([mmdd, name, shopping]) => ({
    date: `${year}-${mmdd}`,
    name,
    kind: "공휴일" as const,
    shopping,
    note: "음력 명절·대체공휴일은 월력요항 확정 후 반영",
  }));
}

export function dayOfWeek(dateISO: string): string {
  const d = new Date(Date.parse(dateISO + "T00:00:00Z"));
  return WEEKDAYS[d.getUTCDay()];
}

/** 오늘 기준(포함하지 않음) 다음 공휴일 목록. D-Day는 달력일 차이다. */
export function nextHolidayHits(todayISO: string, count = 3): HolidayHit[] {
  const year = Number(todayISO.slice(0, 4));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(todayISO) || !Number.isFinite(year)) return [];
  const base = Date.parse(todayISO + "T00:00:00Z");
  const pool: HolidayEntry[] = [];
  for (const y of [year, year + 1]) pool.push(...holidaysFor(y));
  return pool
    .filter((h) => h.date > todayISO)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, count)
    .map((h) => ({
      date: h.date,
      name: h.name,
      kind: h.kind,
      dday: Math.round((Date.parse(h.date + "T00:00:00Z") - base) / 86400000),
      weekday: dayOfWeek(h.date),
      shopping: Boolean(h.shopping),
    }));
}

export type TodayKST = {
  iso: string;
  year: number;
  month: number;
  day: number;
  weekday: string;
  label: string;
};

/** KST(UTC+9) 기준 오늘 날짜. 서버·클라이언트가 같은 날짜를 쓰도록 오프셋으로 계산한다. */
export function kstToday(now = Date.now()): TodayKST {
  const d = new Date(now + 9 * 3600000);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const weekday = WEEKDAYS[d.getUTCDay()];
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { iso, year, month, day, weekday, label: `${year}년 ${month}월 ${day}일(${weekday})` };
}

export function kstClock(isoTimestamp: string): string {
  const t = Date.parse(isoTimestamp);
  if (!Number.isFinite(t)) return "--:--";
  const d = new Date(t + 9 * 3600000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** 다음 GenRank 측정 주 시작일(일요일 00:00 KST)의 날짜. */
export function nextWeekStartISO(todayISO: string): string {
  const d = new Date(Date.parse(todayISO + "T00:00:00Z"));
  const daysToSunday = (7 - d.getUTCDay()) % 7 || 7;
  d.setUTCDate(d.getUTCDate() + daysToSunday);
  return d.toISOString().slice(0, 10);
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

type OpenMeteoPayload = {
  timezone?: unknown;
  daily?: {
    time?: unknown;
    temperature_2m_min?: unknown;
    temperature_2m_max?: unknown;
    precipitation_probability_max?: unknown;
  };
};

/** Open-Meteo 응답을 검증해 7일치만 정규화한다. 값이 비면 ok:false로 표시한다. */
export function normalizeOpenMeteo(payload: unknown, fetchedAt: string): WeatherSnapshot {
  const p = (payload ?? {}) as OpenMeteoPayload;
  const daily = p.daily ?? {};
  const time = Array.isArray(daily.time) ? daily.time : [];
  const mins = Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min : [];
  const maxs = Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max : [];
  const precs = Array.isArray(daily.precipitation_probability_max) ? daily.precipitation_probability_max : [];
  const days: WeatherDay[] = [];
  for (let i = 0; i < time.length && days.length < 7; i++) {
    const date = String(time[i] ?? "");
    const tmin = Number(mins[i]);
    const tmax = Number(maxs[i]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(tmin) || !Number.isFinite(tmax)) continue;
    const rawPrecip = precs[i] == null ? NaN : Number(precs[i]);
    days.push({
      date,
      tmin: round1(tmin),
      tmax: round1(tmax),
      precip: Number.isFinite(rawPrecip) ? Math.max(0, Math.min(100, Math.round(rawPrecip))) : null,
    });
  }
  if (!days.length) {
    return { ok: false, source: "open-meteo", attemptedAt: fetchedAt, reason: "empty", days: [] };
  }
  return {
    ok: true,
    source: "open-meteo",
    fetchedAt,
    timezone: typeof p.timezone === "string" ? p.timezone : "Asia/Seoul",
    days,
  };
}

export type ExternalContext = {
  today: TodayKST;
  weather: WeatherSnapshot;
  holidays: { next: HolidayHit | null; nextShopping: HolidayHit | null; after: HolidayHit | null };
  builtAt: string;
};

export function buildExternalContext(input: { now?: number; weather: WeatherSnapshot }): ExternalContext {
  const now = input.now ?? Date.now();
  const today = kstToday(now);
  const hits = nextHolidayHits(today.iso, 4);
  return {
    today,
    weather: input.weather,
    holidays: {
      next: hits[0] ?? null,
      nextShopping: hits.find((h) => h.shopping) ?? null,
      after: hits[1] ?? null,
    },
    builtAt: new Date(now).toISOString(),
  };
}

export function weatherSummary(weather: WeatherSnapshot) {
  if (!weather.ok || !weather.days.length) return null;
  const days = weather.days;
  const coldest = days.reduce((a, b) => (b.tmin < a.tmin ? b : a));
  const withPrecip = days.filter((d) => d.precip != null);
  const wettest = withPrecip.length
    ? withPrecip.reduce((a, b) => ((b.precip ?? 0) > (a.precip ?? 0) ? b : a))
    : null;
  return { today: days[0], coldest, wettest, tmin7: coldest.tmin, maxPrecip: wettest?.precip ?? null };
}

/** 날씨 실측 조건을 리허설 문장에 쓸 짧은 기준 문구로 바꾼다. */
export function weatherRiskLabel(weather: WeatherSnapshot): string {
  const s = weatherSummary(weather);
  if (!s) return "날씨 조회 지연(조건 미반영)";
  if (s.coldest.tmin <= 0) return `한파 기준(7일 최저 ${s.coldest.tmin}℃ · ${s.coldest.date})`;
  if ((s.maxPrecip ?? 0) >= 50) return `강수 기준(7일 최대 ${s.maxPrecip}% · ${s.wettest!.date})`;
  return `온화 구간(7일 최저 ${s.coldest.tmin}℃ · ${s.coldest.date})`;
}

export type Discovery = {
  targetSku: string;
  targetName: string;
  badge: string;
  line: string;
  firstQuestion: { question: string; slug: string; genrankSlug: string; lostAnswers: number } | null;
  brokenQuestions: number;
  totalQuestions: number;
  lostAnswers: number;
  savedQuestions: number;
  savedAnswers: number;
  replacementLabel: string | null;
  weatherLine: string;
  weatherOk: boolean;
  holidayLine: string | null;
  basisLine: string;
  conditionLine: string;
};

/**
 * 첫 화면 상단에 놓는 실측 발견 1줄.
 * GenRank 실측 질문 변화(analyzeOutageQuestions) + 오늘 외부 실측 조건(날씨·공휴일 D-Day)을
 * 한 문장으로 엮는다. 외부 조회가 실패하면 날씨 조건은 빼고 '조회 지연'으로 명시한다.
 */
export function buildDiscovery(
  g: Guide,
  data: Reading,
  ext: ExternalContext,
  outage: OutageRehearsalSummary = analyzeOutageQuestions(g, data)
): Discovery {
  const target = g.targets[0] ?? g.rows[0]?.p;
  const targetSku = target?.sku ?? "";
  const targetName = target ? nameOf(target) : "1순위 상품";
  const w = weatherSummary(ext.weather);
  const weatherOk = ext.weather.ok && w !== null;

  let weatherLine: string;
  if (ext.weather.ok && w) {
    weatherLine = `서울 오늘 ${w.today.tmin}℃~${w.today.tmax}℃ (Open-Meteo ${kstClock(ext.weather.fetchedAt)} KST 조회)`;
  } else if (ext.weather.ok) {
    weatherLine = "서울 날씨 값 없음";
  } else {
    weatherLine = `서울 날씨 조회 지연 (${kstClock(ext.weather.attemptedAt)} KST 기준)`;
  }

  const holiday = ext.holidays.nextShopping ?? ext.holidays.next;
  const holidayLine = holiday
    ? `다음 공휴일 ${holiday.name} D-${holiday.dday} (${holiday.date})`
    : null;

  let line: string;
  const qlabel = data.mode === "live" ? "실측 질문" : "체험 질문";
  if (outage.totalAnswers === 0) {
    line = `${targetName} 품절 영향을 계산할 GenRank ${qlabel}이 아직 없습니다.`;
  } else if (outage.brokenQuestionCount === 0) {
    line = `${targetName} 품절 시에도 ${qlabel} ${outage.totalQuestions}개 모두 추천 노출이 유지됩니다.`;
  } else if (outage.replacementLabel && outage.savedQuestionCount > 0) {
    line = `${targetName} 품절 시 ${qlabel} ${outage.totalQuestions}개 중 ${outage.brokenQuestionCount}개(답변 ${outage.lostAnswerCount}건)가 끊기고, ${outage.replacementLabel} 교체로 ${outage.savedQuestionCount}개 질문(답변 ${outage.savedAnswerCount}건)을 지킵니다.`;
  } else {
    line = `${targetName} 품절 시 ${qlabel} ${outage.totalQuestions}개 중 ${outage.brokenQuestionCount}개(답변 ${outage.lostAnswerCount}건)가 끊깁니다. 같은 유형 대체 재고가 없어 보강이 필요합니다.`;
  }

  const first = outage.items[0];
  const firstQuestion = first
    ? { question: first.question, slug: first.slug, genrankSlug: first.genrankSlug, lostAnswers: first.lostAnswers }
    : null;

  const basisLine = `오늘(${ext.today.label}) ${weatherLine}${holidayLine ? " · " + holidayLine : ""}`;
  const conditionLine = `${weatherRiskLabel(ext.weather)} · ${holiday ? `${holiday.name} D-${holiday.dday}` : "다음 공휴일 미확인"} · ${ext.today.month}월 ${g.occasion} ${g.focus} 재고 기준`;

  return {
    targetSku,
    targetName,
    badge: data.mode === "live" ? "오늘 실측 발견" : "오늘 외부 조건 발견",
    line,
    firstQuestion,
    brokenQuestions: outage.brokenQuestionCount,
    totalQuestions: outage.totalQuestions,
    lostAnswers: outage.lostAnswerCount,
    savedQuestions: outage.savedQuestionCount,
    savedAnswers: outage.savedAnswerCount,
    replacementLabel: outage.replacementLabel,
    weatherLine,
    weatherOk,
    holidayLine,
    basisLine,
    conditionLine,
  };
}
