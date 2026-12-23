import test from "node:test";
import assert from "node:assert/strict";
import {sample,sampleStock} from "../lib/sample";
import {simulate, type Reading} from "../lib/shop";
import {parseStock,stockCSV,planCSV} from "../lib/csv";
import {dataLoader,requestData,weekStartKST,isNewMeasurementWeek,weekCacheExpiry} from "../lib/genrank";
import {nextHolidayHits,holidaysFor,kstToday,normalizeOpenMeteo,buildExternalContext,buildDiscovery,buildConditionFocus,prioritizeByCondition,nextWeekStartISO,weatherRiskLabel,OPEN_METEO_SEOUL_URL,CONDITION_HOLIDAY_WINDOW_DAYS,type WeatherSnapshot} from "../lib/external-context";
test("한 상품의 품절, 공동 추천과 미회복 구분",()=>{
 const plan=simulate(sampleStock,["VC-101"],sample);
 assert.equal(plan.gaps.length,4);assert.equal(plan.recovered,3);
 assert.equal(plan.swaps[0].pick?.sku,"VC-107");
 assert.equal(plan.missing.size,1);
 assert.ok(!plan.gaps.includes(5));
 assert.match(planCSV(plan,sample,"샘플"),/VC-107/);
});
test("진열 조합 64개에서 중복 회복과 재고 없는 후보 방지",()=>{
 for(let i=0;i<64;i++){
   const plan=simulate(sampleStock,sampleStock.slice(0,6).filter((_,j)=>i&(1<<j)).map(p=>p.sku),sample);
   const picks=plan.swaps.flatMap(s=>s.pick?[s.pick]:[]);
   assert.equal(picks.length,new Set(picks.map(p=>p.sku)).size);
   assert.ok(picks.every(p=>!p.display&&p.stock>0));
   const hits=picks.flatMap(p=>p.restored);
   assert.equal(hits.length,plan.recovered);
   assert.equal(new Set(hits).size,hits.length);
   assert.equal(plan.left+plan.recovered+plan.missing.size,plan.before);
 }
});
test("CSV 왕복, 잘못된 가격, 중복 키, 수식, 깨진 파일 거절",()=>{
 const text=stockCSV(sampleStock);assert.equal(parseStock(text).length,14);
 for(const content of [text.replace("1590000","-1"),text.replace("VC-102","VC-101"),text.replace("로보락","=SUM(1)"),"\uFFFD",""])assert.throws(()=>parseStock(content));
});
test("같은 브랜드의 다른 모델 자동 연결 방지",()=>{
 const data={...sample,answers:[{...sample.answers[0],names:["로보락 가상모델"]}]};
 assert.equal(simulate(sampleStock,["VC-101"],data).before,0);
});
test("공식 응답 형태 모의 호출과 동일 주차, 실패 응답 필터",async()=>{
 const question={slug:"test",text:"무선 청소기",status:"active"};
 const week_start="2026-12-20";
 const calls:string[]=[];
 const data=await requestData("dummy",async(url,opts)=>{
   const u=new URL(String(url));
   calls.push(u.pathname); assert.equal(u.searchParams.get("language"),"ko");
   assert.equal(new Headers(opts?.headers).get("Authorization"),"Bearer dummy");
   assert.ok(!u.href.includes("dummy"));
   if(u.pathname.endsWith("/questions"))return Response.json({questions:[question,{slug:"old",status:"retired"}]});
   if(u.pathname.endsWith("/rankings"))return Response.json({week_start,rankings:[{name:"LG전자",rank:1,previous_rank:3}]});
   assert.equal(u.searchParams.get("slugs"),"test");
   const row={model_id:"abc",status:"ok",entities:[{name:"LG전자"}]};
   return Response.json({results:[{question,week_start,models:[{model_id:"abc",name:"테스트 AI"}],responses:[row,{...row,status:"failed"}]}]});
 });
 assert.equal(calls.length,3);assert.equal(data.mode,"live");assert.equal(data.trends["lg전자"],2);
 assert.equal(data.answers.length,1);assert.equal(data.skipped,1);
});
test("키 없음, 장애 대체, 동시 요청과 한국 일요일 갱신",async()=>{
 let n=0,now=Date.parse("2026-12-26T23:59:00+09:00");
 const load=dataLoader(async():Promise<Reading>=>{n++;if(n===2)throw Error("failure");return {...sample,mode:"live"};},()=>now);
 assert.equal((await load()).mode,"sample");assert.equal(n,0);
 await Promise.all([load("mock"),load("mock")]);assert.equal(n,1);
 now+=61000;assert.equal((await load("mock")).mode,"fallback");assert.equal(n,2);
 now+=301000;assert.equal((await load("mock")).mode,"live");assert.equal(n,3);
});
import { guide,startBoard,swap,validate,exportGuide,delta,encodeShareQuery,applyShareQuery } from "../lib/planner";
import { analyzeOutageQuestions } from "../lib/insights";
import { air, catalog, departments } from "../lib/catalog";
import { lookup, mockProfile } from "../lib/brands";
test("두 분류의 12개월 진열과 재고·공동 추천·복원 검증",()=>{
 for(const {key} of departments)for(let month=1;month<=12;month++){
 const b=startBoard(key,month),d=catalog(key).reading;
 const g=guide(b,d,key);
 assert.ok(g.ordinary>0&&g.sortedScore>=g.current.total);
 assert.ok(Math.abs(g.rows.reduce((n,r)=>n+r.share,0)-100)<0.001);
 assert.ok(g.current.total>=g.loss.total);
 assert.equal(guide({...b,order:g.newOrder},d,key).current.total,g.sortedScore);
 const all=guide({...b,out:b.order},d,key);
 const ids=all.rows.flatMap(r=>r.pick?[r.pick.sku]:[]);
 assert.equal(ids.length,new Set(ids).size);assert.equal(all.loss.total,0);
 const first=g.rows[0];assert.ok(first.pick);
 const edited=swap(b,first);assert.equal(edited.order[0],first.pick.sku);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(edited)),key).order,edited.order);
 assert.ok(!guide(edited,d,key).reserves.some(p=>p.sku===first.p.sku));
 const csv=exportGuide(b,g,d); assert.ok(csv.includes(first.pick.sku)&&csv.includes(first.p.sku));
 }assert.equal(delta(10,0),"비교 기준 없음");
});
test("월 변경에 따른 우선순위와 점수, 품절 후 빈자리",()=>{
 const key=departments[0].key,d=catalog(key).reading;
 const b=startBoard(key,3);const a=guide(b,d,key);
 assert.ok(a.changed);assert.notEqual(a.current.total,guide({...b,month:2},d,key).current.total);
 assert.equal(guide({...b,items:b.items.filter(p=>p.display)},d,key).rows[0].pick,null);
 console.log("3월",a.newOrder, [a.current,a.loss,a.after].map(v=>delta(v.total,a.ordinary)));
});
test("브랜드 검색과 사이트별 출처 및 HTTPS 보호",async()=>{
 const hits:string[]=[];
 const p=await lookup("위닉스",air,async<T>(url:string)=>{
 hits.push(url);
 return (url.includes("search")?{entities:[{id:"w",slug:"위닉스",name:"위닉스"}]}:{
 entity:{name:"위닉스",slug:"위닉스",site:{reading:{crawlers:{gptbot:"open"}},links:{linking_domains:120},cited_pages:{list:[{url:"javascript:1"},{url:"https://review.example/page"}]}}},
 categories:[{key:air,rank:3}],sources:[{domain:"a.example",answers:10,surfaces:3}]}) as T;
 });
 assert.equal(hits.length,2);assert.equal(p?.rank,3);assert.equal(p?.pages.length,1);assert.equal(p?.links,120);
 assert.equal(mockProfile("없는브랜드",air),null);assert.equal(mockProfile("Dyson",air)?.name,"다이슨");
});
test("품절 영향 질문 리허설(Before -> After) 분석 및 공유 링크 복원 검증",()=>{
 const b0=startBoard(departments[0].key,3);
 const g0=guide({...b0,out:[b0.order[0]]},sample,departments[0].key);
 const summary=analyzeOutageQuestions(g0,sample);
 assert.ok(summary.totalAnswers>0&&summary.totalQuestions>0);
 assert.ok(summary.brokenQuestionCount>0);
 assert.ok(summary.savedQuestionCount>0);
 assert.ok(summary.items.every(i=>Boolean(i.slug&&i.question)));
 const b=startBoard(departments[0].key,6);
 const edited={...b,event:true,boost:30,out:[b.order[0]],order:[...b.order.slice(1),b.order[0]]};
 const q=encodeShareQuery(edited);
 const restored=applyShareQuery(startBoard(departments[0].key,3),q,departments[0].key);
 assert.equal(restored.shared,true);
 assert.equal(restored.board.month,6);
 assert.equal(restored.board.event,true);
 assert.equal(restored.board.boost,30);
 assert.deepEqual(restored.board.out,edited.out);
 assert.deepEqual(restored.board.order,edited.order);
});

test("외부 실측: 2026·2027 공휴일 표와 오늘 기준 D-Day 계산",()=>{
 const hits=nextHolidayHits("2026-12-23",3);
 assert.equal(hits[0].date,"2026-12-25");assert.equal(hits[0].name,"크리스마스");assert.equal(hits[0].dday,2);
 assert.equal(hits[1].date,"2027-01-01");assert.equal(hits[1].name,"신정");assert.equal(hits[1].dday,9);
 assert.equal(nextHolidayHits("2027-12-26",1)[0].name,"대체공휴일(크리스마스)");
 const y2027=holidaysFor(2027).map(h=>h.date+" "+h.name);
 assert.ok(y2027.includes("2027-02-09 대체공휴일(설날)"));
 assert.ok(y2027.includes("2027-05-13 부처님오신날"));
 assert.ok(y2027.includes("2027-09-15 추석"));
 assert.ok(y2027.includes("2027-10-04 대체공휴일(개천절)"));
 const y2028=holidaysFor(2028);
 assert.ok(y2028.some(h=>h.date==="2028-01-01"&&h.note));
 assert.equal(kstToday(Date.parse("2026-12-23T08:30:00+09:00")).iso,"2026-12-23");
 assert.equal(nextWeekStartISO("2026-12-23"),"2026-12-27");
 assert.equal(nextWeekStartISO("2026-12-27"),"2027-01-03");
});

test("외부 실측: Open-Meteo 응답 정규화와 실패 시 기준 시각 폴백",()=>{
 assert.ok(OPEN_METEO_SEOUL_URL.includes("latitude=37.5665")&&OPEN_METEO_SEOUL_URL.includes("timezone=Asia%2FSeoul"));
 const good=normalizeOpenMeteo({timezone:"Asia/Seoul",daily:{time:["2026-12-23","2026-12-24","bad-date"],temperature_2m_min:[1.14,-1.44,-99],temperature_2m_max:[8.34,5.61,-99],precipitation_probability_max:[29.4,null,-1]}},"2026-12-22T23:40:00.000Z");
 assert.equal(good.ok,true);
 if(good.ok){assert.equal(good.days.length,2);assert.equal(good.days[0].tmin,1.1);assert.equal(good.days[0].tmax,8.3);assert.equal(good.days[0].precip,29);assert.equal(good.days[1].precip,null);}
 const bad=normalizeOpenMeteo({daily:{time:[]}},"2026-12-22T23:40:00.000Z");
 assert.equal(bad.ok,false);
 if(!bad.ok)assert.equal(bad.attemptedAt,"2026-12-22T23:40:00.000Z");
});

test("첫 화면 실측 발견 1줄: 날씨·공휴일 D-Day와 GenRank 질문 변화 결합",()=>{
 const now=Date.parse("2026-12-23T08:30:00+09:00");
 const good:WeatherSnapshot={ok:true,source:"open-meteo",fetchedAt:"2026-12-22T23:40:00.000Z",timezone:"Asia/Seoul",days:[
  {date:"2026-12-23",tmin:1.1,tmax:8.3,precip:29},{date:"2026-12-24",tmin:-1.4,tmax:5.6,precip:14},
  {date:"2026-12-25",tmin:-10.3,tmax:0.9,precip:2},{date:"2026-12-26",tmin:-12.3,tmax:-6,precip:0},
  {date:"2026-12-27",tmin:-11.1,tmax:-1.5,precip:45},{date:"2026-12-28",tmin:-10,tmax:-2.4,precip:50},{date:"2026-12-29",tmin:-10.3,tmax:1.7,precip:3}
 ]};
 const key=departments[0].key,d=catalog(key).reading;
 const b=startBoard(key,12);const g=guide(b,d,key);
 const ext=buildExternalContext({now,weather:good});
 assert.equal(ext.today.iso,"2026-12-23");assert.equal(ext.holidays.nextShopping?.name,"크리스마스");assert.equal(ext.holidays.nextShopping?.dday,2);
 const disc=buildDiscovery(g,d,ext);
 assert.ok(disc.line.includes("체험 질문")&&disc.line.includes("끊기"));
 assert.equal(disc.badge,"오늘 외부 조건 발견");
 const liveDisc=buildDiscovery(g,{...d,mode:"live"},ext);
 assert.ok(liveDisc.line.includes("실측 질문"));assert.equal(liveDisc.badge,"오늘 실측 발견");
 assert.ok(disc.targetName.length>0);assert.ok(disc.firstQuestion);
 assert.ok(disc.weatherLine.includes("서울 오늘 1.1℃~8.3℃")&&disc.weatherLine.includes("08:40 KST 조회"));
 assert.equal(disc.holidayLine,"다음 공휴일 크리스마스 D-2 (2026-12-25)");
 assert.ok(disc.basisLine.includes("2026년 12월 23일(수)"));
 assert.ok(weatherRiskLabel(good).startsWith("한파 기준"));
 const failed:WeatherSnapshot={ok:false,source:"open-meteo",attemptedAt:"2026-12-22T23:40:00.000Z",reason:"timeout",days:[]};
 const disc2=buildDiscovery(g,d,buildExternalContext({now,weather:failed}));
 assert.ok(disc2.weatherLine.includes("조회 지연")&&!disc2.weatherLine.includes("조회)"));
 assert.equal(disc2.weatherOk,false);
 assert.equal(disc2.holidayLine,"다음 공휴일 크리스마스 D-2 (2026-12-25)");
 assert.ok(weatherRiskLabel(failed).includes("조회 지연"));
});

test("주간 캐시·새 측정 주 감지 근거와 빈 칸 표현 정리",()=>{
 const now=Date.parse("2026-12-23T08:30:00+09:00");
 assert.equal(weekStartKST(now),"2026-12-20");
 assert.equal(isNewMeasurementWeek("2026-12-20",now),false);
 assert.equal(isNewMeasurementWeek("2026-12-13",now),true);
 assert.equal(weekCacheExpiry("2026-12-20",now),Date.parse("2026-12-27T00:00:00+09:00"));
 assert.equal(weekCacheExpiry("2026-12-13",now),now+6*3600000);
 const key=departments[0].key,d=catalog(key).reading;
 const b=startBoard(key,3);const csv=exportGuide(b,guide(b,d,key),d);
 assert.ok(!csv.includes("빈자리 남음")&&!csv.includes("빈자리"));
});

test("orig_3: 날씨·공휴일 조건 → 우선 질문군·품절 결과 인과 규칙",()=>{
 const now=Date.parse("2026-12-23T08:30:00+09:00");
 const cold:WeatherSnapshot={ok:true,source:"open-meteo",fetchedAt:"2026-12-22T23:40:00.000Z",timezone:"Asia/Seoul",currentTemp:4.2,days:[
  {date:"2026-12-23",tmin:1.1,tmax:8.3,precip:29},{date:"2026-12-24",tmin:-1.4,tmax:5.6,precip:14},
  {date:"2026-12-25",tmin:-10.3,tmax:0.9,precip:2},{date:"2026-12-26",tmin:-12.3,tmax:-6,precip:0},
  {date:"2026-12-27",tmin:-11.1,tmax:-1.5,precip:45},{date:"2026-12-28",tmin:-10,tmax:-2.4,precip:50},{date:"2026-12-29",tmin:-10.3,tmax:1.7,precip:3}
 ]};
 const key=departments[0].key,d=catalog(key).reading;
 const b=startBoard(key,12);const g=guide(b,d,key);
 const ext=buildExternalContext({now,weather:cold});
 const live={...d,mode:"live" as const};
 const disc=buildDiscovery(g,live,ext);
 const cf=disc.conditionFocus;
 // 12월 시즌 포커스 '무선'이 아니라 현재 조건(한파 + 크리스마스 D-2) 키워드로 질문군을 고른다.
 assert.equal(cf.matchedQuestions,4);
 assert.equal(cf.matchedAnswers,24);
 assert.ok(cf.matchedSlugs.includes("home-vacuums-best-robot-vacuum"));
 assert.ok(cf.matchedSlugs.includes("home-vacuums-best-wet-dry-mop"));
 assert.ok(cf.matchedSlugs.includes("침구청소기추천해줘"));
 assert.ok(cf.matchedSlugs.includes("가성비좋은핸디청소기추천해줘"));
 assert.ok(cf.matched.every(q=>q.matchedKeywords.length>0&&q.answers===6));
 assert.equal(cf.brokenAnswers,cf.matched.reduce((n,q)=>n+q.brokenAnswers,0));
 assert.ok(cf.brokenQuestions>=1&&cf.brokenAnswers>0);
 assert.ok(cf.summaryLine.includes("한파(현재 4.2℃ · 7일 최저 -12.3℃)"));
 assert.ok(cf.summaryLine.includes("크리스마스 D-2"));
 assert.ok(cf.summaryLine.includes("침구·물걸레·올인원·로봇·핸디"));
 assert.ok(cf.summaryLine.includes("질문 4개(답변 24건)"));
 assert.ok(cf.resultLine.startsWith("이 중 ")&&cf.resultLine.includes("끊기는 질문"));
 assert.ok(cf.ruleNote.includes("휴리스틱")&&cf.ruleNote.includes("실측 질문 8개 원문 키워드 매칭"));
 assert.ok(disc.line.includes("실측 질문")); // 기존 발견 1줄은 그대로 유지
 assert.equal(disc.weatherLine,"서울 지금 4.2℃ · 1.1~8.3℃ (Open-Meteo 08:40 KST 조회)");
 const discNoCur=buildDiscovery(g,live,{...ext,weather:{...cold,currentTemp:null}});
 assert.equal(discNoCur.weatherLine,"서울 오늘 1.1℃~8.3℃ (Open-Meteo 08:40 KST 조회)");
 // 공휴일 D-3 밖이면 공휴일 가중을 넣지 않는다.
 const far=buildExternalContext({now:Date.parse("2026-12-20T08:30:00+09:00"),weather:cold});
 const farFocus=buildConditionFocus(g,live,far);
 assert.deepEqual(farFocus.signals.map(s=>s.id),["cold"]);
 assert.ok(farFocus.ruleNote.includes("D-3 밖"));
 // 강수 기준: 온화한데 최대 강수확률 50% 이상이면 물걸레 질문만 당긴다.
 const rainy:WeatherSnapshot={ok:true,source:"open-meteo",fetchedAt:"2026-12-22T23:40:00.000Z",timezone:"Asia/Seoul",currentTemp:12.1,days:[
  {date:"2026-12-23",tmin:5,tmax:12,precip:60},{date:"2026-12-24",tmin:4,tmax:11,precip:70},{date:"2026-12-25",tmin:5,tmax:10,precip:20}
 ]};
 const rainFocus=buildConditionFocus(g,live,buildExternalContext({now,weather:rainy}));
 assert.equal(rainFocus.signals[0].id,"rain");
 assert.deepEqual(rainFocus.keywords,["물걸레","올인원","로봇","핸디"]);
 assert.equal(rainFocus.matchedQuestions,3);
 assert.equal(rainFocus.matchedAnswers,18);
 // 날씨 조회 실패 시 시즌 포커스 키워드로 안전하게 폴백하고 규칙에 그 사실을 적는다.
 const failed:WeatherSnapshot={ok:false,source:"open-meteo",attemptedAt:"2026-12-22T23:40:00.000Z",reason:"timeout",days:[]};
 const failFocus=buildConditionFocus(g,live,buildExternalContext({now,weather:failed}));
 assert.equal(failFocus.signals[0].id,"weather-na");
 assert.ok(failFocus.summaryLine.includes("날씨 조회 지연"));
 assert.deepEqual(failFocus.keywords,["무선","올인원","로봇","핸디"]);
 assert.equal(failFocus.matchedQuestions,4);
 assert.equal(failFocus.matchedAnswers,24);
 assert.ok(failFocus.ruleNote.includes("날씨 조회 지연"));
 assert.ok(failFocus.ruleNote.includes("휴리스틱"));
 // 공기청정기 분류처럼 조건 키워드가 0건이면 시즌 포커스('난방기')로 한 번 더 찾는다.
 const airReading=catalog(air).reading;const ag=guide(startBoard(air,12),airReading,air);
 const airFocus=buildConditionFocus(ag,{...airReading,mode:"live"},ext);
 assert.ok(airFocus.usedFocusFallback);
 assert.ok(airFocus.matchedQuestions>0&&airFocus.keywords.includes("난방기"));
 // 조건 우선 질문을 결과 목록 맨 앞으로 당긴다. 나머지 순서는 유지.
 const ordered=prioritizeByCondition([{slug:"a"},{slug:"b"},{slug:"c"}],["c"]);
 assert.deepEqual(ordered.map(i=>i.slug),["c","a","b"]);
 assert.equal(CONDITION_HOLIDAY_WINDOW_DAYS,3);
 // Open-Meteo current 파싱(응답에 없으면 null)
 const withCur=normalizeOpenMeteo({current:{temperature_2m:4.24},daily:{time:["2026-12-23"],temperature_2m_min:[1.1],temperature_2m_max:[8.3],precipitation_probability_max:[22]}},"2026-12-22T23:40:00.000Z");
 assert.equal(withCur.ok,true);if(withCur.ok)assert.equal(withCur.currentTemp,4.2);
 const noCur=normalizeOpenMeteo({daily:{time:["2026-12-23"],temperature_2m_min:[1.1],temperature_2m_max:[8.3],precipitation_probability_max:[22]}},"2026-12-22T23:40:00.000Z");
 assert.equal(noCur.ok,true);if(noCur.ok)assert.equal(noCur.currentTemp,null);
});
