import test from "node:test";
import assert from "node:assert/strict";
import {sample,sampleStock} from "../lib/sample";
import {simulate, type Reading} from "../lib/shop";
import {parseStock,stockCSV,planCSV} from "../lib/csv";
import {dataLoader,requestData} from "../lib/genrank";
test("한 상품의 품절, 공동 추천과 빈자리 구분",()=>{
 const plan=simulate(sampleStock,["VC-101"],sample);
 assert.equal(plan.gaps.length,4);assert.equal(plan.recovered,3);
 assert.equal(plan.swaps[0].pick?.sku,"VC-107");
 assert.equal(plan.missing.size,1);
 assert.ok(!plan.gaps.includes(5));
 assert.match(planCSV(plan,sample,"기본 구성"),/VC-107/);
});
test("진열 조합 64개에서 대체 상품 중복 배정과 재고 없는 후보 방지",()=>{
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
import {summarizeSources,storeReport} from "../lib/store-report";
test("출처 전체 분모, 주차 불일치, 중복 브랜드, 자료 부재 구분",()=>{
 const week=sample.week;
 const a=mockProfile("로보락",departments[0].key)!;
 const domains=["youtube.com","news.test","shop.test","test.com","blog.test"].map((domain,i)=>({domain,answers:5-i,surfaces:1}));
 const x={...a,week,allSources:domains};
 const y={...a,week,slug:"other",allSources:[{domain:"www.youtube.com",answers:5,surfaces:3}]};
 const r=summarizeSources([x,x,y,{...x,slug:"late",week:"2026-12-13"},{...x,slug:"missing",sourcesComplete:false}],week);
 assert.equal(r.leaders,2);assert.equal(r.denominator,20);assert.equal(r.domains[0].answers,10);
 assert.equal(r.domains[0].entities.length,2);
 assert.equal(summarizeSources([],week).domains.length,0);
});
test("가게 직접 언급은 답변마다 한 번, 다른 상호 검색 결과와 실제 0건을 구분",async()=>{
 const d:Reading={...sample,mode:"live",leaders:[],answers:[{...sample.answers[0],names:["Dyson","다이슨","다이슨 V16"]}]};
 const calls:string[]=[];
 const read=async<T>(url:string)=>{calls.push(url);return (url.includes("search")?{entities:[{name:"다이슨",slug:"dyson-2",id:"shop"}]}:{entity:{name:"Dyson",slug:"dyson-2"},categories:[{key:air,rank:1,mentions_4w:0}],sources:[],runs:[{status:"completed",week_start:d.week}]}) as T};
 const zero=await storeReport("미등록 가게",air,d,read);
 assert.equal(zero.direct,0);assert.equal(zero.slug,null);assert.equal(calls.length,1);
 const hit=await storeReport("다이슨",air,d,read);assert.equal(hit.direct,1);assert.equal(hit.official,"Dyson");assert.equal(hit.mentions4w,0);
 await assert.rejects(storeReport("다이슨",air,d,async()=>{throw Error("429")}),/429/);
});
test("인용 출처 일부와 전체 요청 제한을 구분",async()=>{
 const d:Reading={...catalog(air).reading,mode:"live"};
 const read=async<T>(url:string)=>{
   if(url.includes("search"))return {entities:[]} as T;
   if(!url.includes(encodeURIComponent(d.leaders![0].id)))throw Error("429");
   return {entity:{name:"LG전자",slug:"lg"},categories:[],sources:[{domain:"a.test",answers:3,surfaces:1}],runs:[{status:"completed",week_start:d.week}]} as T
 };
 const r=await storeReport("미등록",air,d,read);assert.equal(r.leaders,1);assert.equal(r.expected,5);assert.equal(r.limited,true);
 await assert.rejects(storeReport("미등록",air,d,async<T>(url:string)=>{if(url.includes("search"))return {entities:[]} as T;throw Error("429")}),/429/);
});
