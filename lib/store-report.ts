import {lookup, matchLeader, mockProfile, type Profile} from "./brands";
import {aliasTerms, normal, type Reading} from "./shop";

type Reader = <T>(path:string)=>Promise<T>;
type Source = {domain:string;answers:number;entities:{name:string;slug:string;answers:number}[]};

export function summarizeSources(entries:Profile[],week:string){
  const totals=new Map<string,Source>();
  const included=new Set<string>();
  for(const entry of entries){
    if(entry.week!==week || included.has(entry.slug) || !entry.sourcesComplete)continue;
    included.add(entry.slug);
    const seen=new Set<string>();
    for(const source of entry.allSources){
      const host=source.domain?.toLowerCase().trim().replace(/^www\./,"").replace(/\.$/,"");
      if(!host || seen.has(host) || !Number.isSafeInteger(source.answers) || source.answers<=0)continue;
      seen.add(host);
      const row=totals.get(host)??{domain:host,answers:0,entities:[] as Source["entities"]};
      row.answers+=source.answers;
      row.entities.push({name:entry.name,slug:entry.slug,answers:source.answers});
      totals.set(host,row);
    }
  }
  const all=[...totals.values()].sort((a,b)=>b.answers-a.answers||a.domain.localeCompare(b.domain));
  const denominator=all.reduce((n,s)=>n+s.answers,0);
  return {denominator,leaders:included.size,domains:all.slice(0,3)};
}

export function suggestion(host:string,product:string){
  if(/(^|\.)youtu(be\.com|\.be)$/.test(host))
    return product+"의 실제 사용 장면과 대체품의 차이를 짧은 영상으로 찍고 설명란에 모델명과 구매처를 적어 보세요.";
  if(/(^|\.)blog\.naver\.com$/.test(host))
    return product+"의 사용 사진과 불편했던 점, 대체품과의 차이를 네이버 블로그에 정리해 보세요.";
  if(/(^|\.)(coupang\.com|smartstore\.naver\.com|shopping\.naver\.com|danawa\.com)$/.test(host))
    return product+"의 모델명·규격·호환 조건을 해당 상품 페이지와 자사몰에 같은 표기로 정리해 보세요.";
  return product+"을 다룬 인용 글부터 확인하고, 반복해서 묻는 사양과 대체품의 차이를 상세 페이지에 보강해 보세요.";
}

export async function storeReport(name:string,key:string,data:Reading,read:Reader){
  const live=data.mode==="live";
  const top=(data.leaders??[]).slice(0,5);
  const own=matchLeader(name,data.leaders);
  const shop=live?await lookup(name,key,read,own,true):mockProfile(name,key);
  const names=new Set([...aliasTerms(name),...(shop?aliasTerms(shop.name):[])]);
  const direct=data.answers.filter(a=>a.names.some(n=>names.has(normal(n)))).length;
  const results=await Promise.allSettled(top.map(async l=>{
    if(shop?.slug===l.slug)return shop;
    return live?lookup(l.name,key,read,l):mockProfile(l.name,key);
  }));
  const profiles=results.flatMap(r=>r.status==="fulfilled"&&r.value?[r.value]:[]);
  const sources=summarizeSources(profiles,data.week);
  const failed=results.filter(r=>r.status==="rejected");
  const limited=failed.some(r=>r.status==="rejected"&&isLimited(r.reason));
  if(!sources.leaders && failed.length)throw Error(limited?"429":"조회 지연");
  return {name,slug:shop?.slug??null,official:shop?.name??null,week:data.week,direct,
    total:data.answers.length,mentions4w:shop?.week===data.week?shop.mentions4w:null,
    ...sources,expected:top.length,limited,failed:failed.length};
}
export type StoreReport=Awaited<ReturnType<typeof storeReport>>;
export const isLimited=(e:unknown)=>e instanceof Error&&e.message.includes("429");
