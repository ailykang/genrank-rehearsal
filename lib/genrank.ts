import { category, normal, type Reading, type Leader, type Answer } from "./shop";
import { sample } from "./sample";

type Question = { slug:string; text:string; status:string };
type Result = {
  week_start:string; question:Question;
  models: {model_id:string;name:string}[];
  responses: {status:string;model_id:string;entities:{name:string}[]}[];
};
type Ranking = {week_start:string; rankings:Leader[]};
type Bulk = {results:Result[];missing?:string[]};
export function normalizeGenRank(list:Question[], bulk:Bulk, ranking:Ranking): Reading {
  const week = ranking.week_start;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(week)) throw Error("week");
  const known = new Set(list.map(q=>q.slug));
  const seen = new Set<string>();
  const answers: Answer[]=[];
  let skipped=bulk.missing?.length??0;
  for(const item of bulk.results) {
    const q = item.question;
    if (!known.has(q.slug) || item.week_start!==week || !q.text) {skipped++;continue;}
    const models = new Map(item.models.map(m=>[m.model_id,m.name]));
    for(const response of item.responses) {
      const key = q.slug+"|"+response.model_id;
      if(response.status!=="ok" || seen.has(key)) {skipped++;continue;}
      const names = response.entities.map(e=>e.name).filter(n=>typeof n==="string" && n.length>0);
      if(!names.length) {skipped++;continue;}
      seen.add(key);
      answers.push({question:q.text,slug:q.slug,model:models.get(response.model_id) || response.model_id,names});
    }
  }
  if(!answers.length) throw Error("empty");
  const trends = Object.fromEntries(ranking.rankings.filter(r=>typeof r.previous_rank==="number")
    .map(r=>[normal(r.name), Number(r.previous_rank)-r.rank]));
  return {week,mode:"live",answers,trends,skipped,leaders:ranking.rankings.filter(r=>r.rank>0 && r.name && r.slug && r.id).sort((a,b)=>a.rank-b.rank)};
}

export async function requestData(key:string, send:typeof fetch=fetch,categoryKey=category):Promise<Reading> {
  async function get<T>(path:string, params:Record<string,string>={}):Promise<T>{
    const query=new URLSearchParams({language:"ko",...params});
    const url="https://www.genrank.com/api/v2/"+path+"?"+query;
    for(let attempt=0;attempt<3;attempt++){
      const res=await send(url,{
        headers:{Authorization:"Bearer "+key},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)
      });
      if(res.status===429 && attempt<2){
        const retryAfter=Number(res.headers.get("retry-after"));
        const waitMs=Number.isFinite(retryAfter)&&retryAfter>0 ? Math.min(retryAfter*1000,4000) : 1200*(attempt+1);
        await new Promise(r=>setTimeout(r,waitMs));
        continue;
      }
      if(!res.ok) throw Error("status-"+res.status);
      return res.json() as Promise<T>;
    }
    throw Error("status-429");
  }
  const base="categories/"+categoryKey;
  const {questions}=await get<{questions:Question[]}>(base+"/questions",{limit:"50"});
  const active=questions.filter(q=>q.status==="active" && q.slug);
  if(!active.length) throw Error("no-active");
  const bulk=await get<Bulk>("questions/results",{slugs:active.map(q=>q.slug).join(",")});
  const ranking=await get<Ranking>(base+"/rankings",{limit:"100"});
  return normalizeGenRank(active,bulk,ranking);
}

function weekStart(now:number) {
  const date=new Date(now+9*3600000);
  date.setUTCDate(date.getUTCDate()-date.getUTCDay());
  return date.toISOString().slice(0,10);
}
// 하나의 로컬 서버에서 동시에 열린 탭도 같은 요청을 공유한다.
export function dataLoader(read=requestData, clock=Date.now,example:Reading=sample) {
  let cache:Promise<Reading>|undefined;
  let expires=0;
  return (key?:string):Promise<Reading>=>{
    if(!key?.trim()) return Promise.resolve(example);
    const now=clock();
    if(cache && now<expires) return cache;
    const start=weekStart(now);
    expires=now+60000;
    cache=read(key.trim()).then(data=>{
      expires=data.week===start ? Date.parse(start+"T00:00:00+09:00")+7*86400000 : now+6*3600000;
      return data;
    }).catch(()=>{
      expires=now+30000;
      return {...example,mode:"fallback" as const};
    });
    return cache;
  };
}

