"use client";
import {useState} from "react";
import {Search,ExternalLink,RefreshCw} from "lucide-react";
import {brandURL,sourceURL} from "../lib/catalog";
import {mockProfile,type Profile} from "../lib/brands";
import type {Reading} from "../lib/shop";
import {Sources} from "./sources";

type LoadingState={kind:"loading";slow:boolean};
type ErrorState={kind:"error";reason:string};
type Result=Profile|LoadingState|ErrorState|null;

export function Competition({data,dept}:{data:Reading;dept:string}){
 const [extra,setExtra]=useState<string[]>([]);
 const [result,set]=useState<Map<string,Result>>(new Map());
 const [query,change]=useState("");
 const [issue,warn]=useState("");
 const top=data.leaders?.slice(0,5)??[];
 const live=data.mode==="live";

 async function get(name:string,auto:boolean){
   const update=(v:Result)=>set(prev=>new Map(prev).set(name,v));
   if(!live){update(mockProfile(name,dept));return}
   update({kind:"loading",slow:false});
   const slowTimer=window.setTimeout(()=>{
    set(prev=>{
     const cur=prev.get(name);
     if(cur&&"kind" in cur&&cur.kind==="loading")return new Map(prev).set(name,{kind:"loading",slow:true});
     return prev;
    });
   },2500);
   try{
    const r=await fetch("/api/compare",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:dept,name,auto})});
    if(r.status===429){update({kind:"error",reason:"요청이 일시적으로 몰려 지연됐습니다(429 한도 초과). 몇 초 뒤 다시 시도해 주세요."});return}
    if(r.status===503){update({kind:"error",reason:"실측 자료를 불러올 수 없습니다. 잠시 후 다시 시도하세요."});return}
    if(!r.ok){update({kind:"error",reason:`출처 조회에 실패했습니다(HTTP ${r.status}).`});return}
    update((await r.json()).result);
   }catch{
    update({kind:"error",reason:"네트워크 연결이 불안정해 출처를 불러오지 못했습니다."});
   }finally{
    window.clearTimeout(slowTimer);
   }
 }
 const search=()=>{
   const names=[...new Set(query.split(/[,，]/).map(s=>s.trim()).filter(Boolean))];
   if(!names.length||names.length>3||names.some(s=>s.length>60)){warn("브랜드 이름을 쉼표로 구분해 1~3개 입력하세요.");return}
   warn("");setExtra(names);for(const n of names)void get(n,false);
 };
 const rows=[...extra.map(name=>({name,auto:false})),...top.map(t=>({name:t.name,auto:true}))];
 return <section className="paper competition" id="competitors"><div className="line"><h2>경쟁 브랜드 비교</h2><a href={sourceURL(dept)} target="_blank" rel="noreferrer">출처: GenRank.com <ExternalLink size={14}/></a></div>
 <p>{data.week} 시작 주 · {live?"분류별 종합 순위":"가상 순위와 인용 자료"} · 함께 인용한 출처만으로 추천 이유를 단정할 수 없습니다.</p>
 <p>브랜드를 쉼표로 구분해 최대 3개까지 추가할 수 있어요.</p>
 <form onSubmit={e=>{e.preventDefault();search()}}><input aria-label="경쟁 브랜드" value={query} onChange={e=>change(e.target.value)} placeholder="비교할 브랜드명 입력" maxLength={182}/><button className="btn"><Search size={17}/>직접 비교</button></form>
 {issue&&<p role="alert" className="error">{issue}</p>}
 {extra.length>0&&<button className="link" onClick={()=>{setExtra([]);change("");warn("")}}>직접 입력 지우기</button>}
 {rows.length===0&&<p className="emptyState" role="status">표시할 경쟁 브랜드 데이터가 비어 있습니다(0건). 상단 분류를 바꾸거나 브랜드를 직접 검색해 주세요.</p>}
 <div className="compare">{rows.map(({name,auto})=>{
  const leader=top.find(t=>t.name===name);
  const res=result.has(name)?result.get(name):!live?mockProfile(name,dept):undefined;
  const isLoad=typeof res==="object"&&res!==null&&"kind" in res&&res.kind==="loading";
  const isErr=typeof res==="object"&&res!==null&&"kind" in res&&res.kind==="error";
  const info=typeof res==="object"&&res!==null&&!("kind" in res)?res:null;
  const slug=info?.slug??leader?.slug;
  const rank=leader?.rank??info?.rank;
  return <div className="rival" key={String(auto)+name}>
    <div className="rivalTitle"><span className="tag">{auto?rank+"위":"직접 입력"+(rank?" · "+rank+"위":"")}</span>
    <b>{info?.name??name}</b>{leader?.previous_rank!=null&&leader.previous_rank!==leader.rank&&<small className="rank">{leader.previous_rank}위 → {leader.rank}위</small>}
    {slug&&(!live || leader || data.leaders?.some(l=>l.slug===slug))&&<a href={"/brand/"+encodeURIComponent(slug)+"?dept="+dept}>상세</a>}</div>
    <div>
     {info?(
      <details open={!auto}><summary>{info.sources[0]?.domain??"인용 내역"} · {info.sources[0]?info.sources[0].answers+"건 · ":""}출처 보기</summary><Sources info={info}/>{info.week&&<small>최근 완료 주 {info.week}</small>}</details>
     ):res===null?(
      <p className="emptyResult">{live?"일치하는 브랜드가 없습니다. 영문·한글 공식 브랜드명으로 다시 검색해 보세요.":"기본 목록에 없는 브랜드입니다."}</p>
     ):isLoad?(
      <div className="skeletonWrap" role="status" aria-live="polite">
       <span className="skeletonBar"/>
       <span className="skeletonBar short"/>
       <small>{res.slow?"응답이 지연되고 있습니다. 잠시만 기다려 주세요…":"출처와 인용 도메인을 불러오는 중입니다…"}</small>
      </div>
     ):isErr?(
      <div className="inlineError" role="alert">
       <p>{res.reason}</p>
       <button className="btn miniBtn" onClick={()=>get(name,auto)}><RefreshCw size={13}/>다시 시도</button>
      </div>
     ):(
      <button className="link" onClick={()=>get(name,auto)}>인용 출처 보기</button>
     )}
    </div>
    {slug&&<a href={brandURL(slug)} target="_blank" rel="noreferrer">{data.week} 시작 주 · GenRank.com ↗</a>}
  </div>})}</div></section>
}
