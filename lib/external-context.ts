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
import { analyzeOutageQuestions, questionSlug, type OutageRehearsalSummary } from "./insights";
import { nameOf, type Guide } from "./planner";
import { normal, type Reading } from "./shop";

export const OPEN_METEO_SEOUL_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max&current=temperature_2m&timezone=Asia%2FSeoul&forecast_days=7";

export type WeatherDay = { date: string; tmin: number; tmax: number; precip: number | null };
export type WeatherSnapshot =
  | { ok: true; source: "open-meteo"; fetchedAt: string; timezone: string; currentTemp?: number | null; days: WeatherDay[] }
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
  current?: { temperature_2m?: unknown };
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
  const rawCurrent = p.current?.temperature_2m;
  const current = rawCurrent == null ? NaN : Number(rawCurrent);
  return {
    ok: true,
    source: "open-meteo",
    fetchedAt,
    timezone: typeof p.timezone === "string" ? p.timezone : "Asia/Seoul",
    // 현재 기온(요청의 current=temperature_2m). 이전 캐시 응답에는 없을 수 있어 null로 둔다.
    currentTemp: Number.isFinite(current) ? round1(current) : null,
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

/* ------------------------------------------------------------------
 * orig_3: 날씨·공휴일 조건 → 우선 질문군 인과 규칙 (결정론적, 휴리스틱)
 *
 * 외부 실측 조건(Open-Meteo 현재 기온·7일 최저·최대 강수확률, 다음 공휴일 D-Day)을
 * 실제 GenRank 실측 질문 원문과 키워드로 매칭해 "오늘 먼저 볼 질문군"을 정한다.
 * 측정된 응답 수·품절 영향은 바꾸지 않고, 결과 목록의 우선순위(정렬)만 바꾼다.
 * 규칙은 아래 표에 고정한 휴리스틱이며 화면에도 같은 규칙을 그대로 표시한다.
 * ------------------------------------------------------------------ */
export const CONDITION_KEYWORDS = {
  cold: ["침구", "물걸레"],
  rain: ["물걸레"],
  holiday: ["올인원", "로봇", "핸디"],
} as const;
/** 공휴일이 이 일수 이내(D-Day)로 다가오면 여행·손님 준비 질문에 가중한다. */
export const CONDITION_HOLIDAY_WINDOW_DAYS = 3;

export type ConditionSignal = { id: string; label: string; keywords: string[]; rule: string };
export type ConditionQuestion = {
  slug: string;
  question: string;
  answers: number;
  matchedKeywords: string[];
  brokenAnswers: number;
  savedAnswers: number;
};
export type ConditionFocus = {
  signals: ConditionSignal[];
  keywords: string[];
  matched: ConditionQuestion[];
  matchedSlugs: string[];
  matchedQuestions: number;
  matchedAnswers: number;
  brokenQuestions: number;
  brokenAnswers: number;
  savedQuestions: number;
  savedAnswers: number;
  usedFocusFallback: boolean;
  summaryLine: string;
  resultLine: string;
  ruleNote: string;
};

/** 조건 우선 질문( matchedSlugs )을 결과 목록 맨 앞으로 당긴다. 나머지 순서는 그대로 둔다. */
export function prioritizeByCondition<T extends { slug: string }>(items: T[], matchedSlugs: Iterable<string>): T[] {
  const set = new Set(matchedSlugs);
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => Number(set.has(b.item.slug)) - Number(set.has(a.item.slug)) || a.i - b.i)
    .map((x) => x.item);
}

export function buildConditionFocus(
  g: Guide,
  data: Reading,
  ext: ExternalContext,
  outage: OutageRehearsalSummary = analyzeOutageQuestions(g, data)
): ConditionFocus {
  const w = weatherSummary(ext.weather);
  const weatherOk = ext.weather.ok && w !== null;
  const currentTemp = ext.weather.ok && typeof ext.weather.currentTemp === "number" ? ext.weather.currentTemp : null;
  const signals: ConditionSignal[] = [];

  if (!weatherOk || !w) {
    signals.push({ id: "weather-na", label: "날씨 조회 지연", keywords: [g.focus], rule: `날씨 조회 지연→시즌 포커스 '${g.focus}'` });
  } else if (w.tmin7 <= 0) {
    const tempText = currentTemp !== null ? `현재 ${currentTemp}℃ · ` : "";
    signals.push({ id: "cold", label: `한파(${tempText}7일 최저 ${w.tmin7}℃)`, keywords: [...CONDITION_KEYWORDS.cold], rule: "7일 최저 0℃ 이하→침구·물걸레" });
  } else if ((w.maxPrecip ?? 0) >= 50) {
    signals.push({ id: "rain", label: `강수(최대 ${w.maxPrecip}% · ${w.wettest!.date})`, keywords: [...CONDITION_KEYWORDS.rain], rule: "강수확률 50% 이상→물걸레" });
  } else {
    signals.push({ id: "mild", label: `온화(7일 최저 ${w.tmin7}℃)`, keywords: [g.focus], rule: `온화→${ext.today.month}월 시즌 포커스 '${g.focus}'` });
  }

  const holiday = ext.holidays.nextShopping ?? ext.holidays.next;
  if (holiday && holiday.dday <= CONDITION_HOLIDAY_WINDOW_DAYS) {
    signals.push({
      id: "holiday",
      label: `${holiday.name} D-${holiday.dday}`,
      keywords: [...CONDITION_KEYWORDS.holiday],
      rule: `공휴일 D-${CONDITION_HOLIDAY_WINDOW_DAYS} 이내→올인원·로봇·핸디`,
    });
  }

  // 질문별 답변 수와 현재 품절 선택에서 끊기는 답변·교체로 지키는 답변을 집계한다.
  const gapSet = new Set(g.gaps);
  type Agg = { slug: string; question: string; answers: number; broken: number; saved: number };
  const agg = new Map<string, Agg>();
  data.answers.forEach((ans, idx) => {
    const slug = questionSlug(ans);
    const cur = agg.get(slug) ?? { slug, question: ans.question, answers: 0, broken: 0, saved: 0 };
    cur.answers += 1;
    if (gapSet.has(idx)) {
      cur.broken += 1;
      if (g.after.answers.has(idx)) cur.saved += 1;
    }
    agg.set(slug, cur);
  });

  const matchBy = (keywords: string[]) => {
    const out: ConditionQuestion[] = [];
    for (const a of agg.values()) {
      const qn = normal(a.question);
      const hits = keywords.filter((k) => qn.includes(normal(k)));
      if (!hits.length) continue;
      out.push({ slug: a.slug, question: a.question, answers: a.answers, matchedKeywords: hits, brokenAnswers: a.broken, savedAnswers: a.saved });
    }
    return out.sort((x, y) => y.brokenAnswers - x.brokenAnswers || y.answers - x.answers || x.question.localeCompare(y.question));
  };

  let keywords = [...new Set(signals.flatMap((s) => s.keywords))];
  let matched = matchBy(keywords);
  let usedFocusFallback = false;
  // 조건 키워드가 한 건도 안 맞으면(예: 공기청정기 분류) 이달 시즌 포커스 품목 키워드로 한 번 더 찾는다.
  if (!matched.length && !keywords.includes(g.focus)) {
    usedFocusFallback = true;
    keywords = [...new Set([...keywords, g.focus])];
    matched = matchBy(keywords);
  }

  const matchedQuestions = matched.length;
  const matchedAnswers = matched.reduce((n, q) => n + q.answers, 0);
  const brokenQuestions = matched.filter((q) => q.brokenAnswers > 0).length;
  const brokenAnswers = matched.reduce((n, q) => n + q.brokenAnswers, 0);
  const savedQuestions = matched.filter((q) => q.savedAnswers > 0).length;
  const savedAnswers = matched.reduce((n, q) => n + q.savedAnswers, 0);
  const totalQuestions = agg.size;
  const qlabel = data.mode === "live" ? "실측 질문" : "체험 질문";
  const signalText = signals.map((s) => s.label).join(" · ");
  const keywordText = keywords.join("·");

  const summaryLine =
    matchedQuestions > 0
      ? `${signalText} → ${keywordText} 질문 ${matchedQuestions}개(답변 ${matchedAnswers}건)를 먼저 점검`
      : `${signalText} → ${keywordText} 키워드에 맞는 ${qlabel} 없음`;

  let resultLine: string;
  if (matchedQuestions === 0) {
    resultLine = "";
  } else if (brokenQuestions === 0) {
    resultLine = `이 중 ${outage.targetLabel} 품절로 끊기는 질문은 없고, ${matchedQuestions}개 모두 노출이 유지됩니다.`;
  } else if (outage.replacementLabel && savedQuestions > 0) {
    resultLine = `이 중 ${outage.targetLabel} 품절로 끊기는 질문 ${brokenQuestions}개(답변 ${brokenAnswers}건), ${outage.replacementLabel} 교체로 ${savedQuestions}개(답변 ${savedAnswers}건)를 지킵니다.`;
  } else {
    resultLine = `이 중 ${outage.targetLabel} 품절로 끊기는 질문 ${brokenQuestions}개(답변 ${brokenAnswers}건), 같은 유형 대체 재고가 없어 보강이 필요합니다.`;
  }

  const rules = signals.map((s) => s.rule).join(" · ");
  const fallbackNote = usedFocusFallback ? ` · 매칭 0건이라 시즌 포커스 '${g.focus}' 포함` : "";
  const holidayNote = holiday && holiday.dday > CONDITION_HOLIDAY_WINDOW_DAYS ? ` · 다음 공휴일 ${holiday.name} D-${holiday.dday}은 D-${CONDITION_HOLIDAY_WINDOW_DAYS} 밖` : "";
  const ruleNote = `휴리스틱 규칙: ${rules}${fallbackNote}${holidayNote} · ${qlabel} ${totalQuestions}개 원문 키워드 매칭`;

  return {
    signals,
    keywords,
    matched,
    matchedSlugs: matched.map((q) => q.slug),
    matchedQuestions,
    matchedAnswers,
    brokenQuestions,
    brokenAnswers,
    savedQuestions,
    savedAnswers,
    usedFocusFallback,
    summaryLine,
    resultLine,
    ruleNote,
  };
}

export type Discovery = {
  targetSku: string;
  targetName: string;
  badge: string;
  line: string;
  conditionFocus: ConditionFocus;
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
    const clock = kstClock(ext.weather.fetchedAt);
    // 현재 기온이 있으면 한 줄에 함께 적고, 없으면(이전 캐시) 오늘 최저~최고만 적는다.
    weatherLine = typeof ext.weather.currentTemp === "number"
      ? `서울 지금 ${ext.weather.currentTemp}℃ · ${w.today.tmin}~${w.today.tmax}℃ (Open-Meteo ${clock} KST 조회)`
      : `서울 오늘 ${w.today.tmin}℃~${w.today.tmax}℃ (Open-Meteo ${clock} KST 조회)`;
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

  // 날씨·공휴일 조건이 실제 질문군을 어떻게 앞으로 당기는지(orig_3) 한 Discovery에 함께 담는다.
  const conditionFocus = buildConditionFocus(g, data, ext, outage);
  if (conditionFocus.matchedQuestions === 0) conditionFocus.resultLine = line;

  return {
    targetSku,
    targetName,
    badge: data.mode === "live" ? "오늘 실측 발견" : "오늘 외부 조건 발견",
    line,
    conditionFocus,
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
