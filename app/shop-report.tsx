"use client";
import {useEffect,useRef,useState} from "react";
import {Search, X, ExternalLink} from "lucide-react";
import {brandURL,sourceURL} from "../lib/catalog";
import {storeReport,suggestion,type StoreReport} from "../lib/store-report";
import type {Reading} from "../lib/shop";

export default function ShopReport({dept,data,product}:{dept:string;data:Reading;product:string}){
 const [query,setQuery]=useState("");
 const [term,setTerm]=useState("");
 const [report,setReport]=useState<StoreReport|null>(null);
 const [loading,busy]=useState(false),[slow,delay]=useState(false);
 const [error,warn]=useState("");
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 const live=data.mode==="live";
 async function run(raw:string){
   const name=raw.trim();
   active.current?.abort();
   const controller=new AbortController();
   active.current=controller;
   setTerm(name);setReport(null);delay(false);warn("");busy(false);
   if(!/^[\p{L}\p{N} .&'()_+-]{1,80}$/u.test(name)){
     warn("가게명이나 브랜드명을 입력하세요. 주소와 특수문자는 빼 주세요.");return;
   }
   busy(true);
   const timer=setTimeout(()=>delay(true),2500);
   const deadline=setTimeout(()=>controller.abort(),35000);
   try{
     if(!live){
       setReport(await storeReport(name,dept,data,async()=>{throw Error("offline")}));
       return;
     }
     const response=await fetch("/api/compare",{method:"POST",headers:{"Content-Type":"application/json"},
       body:JSON.stringify({key:dept,name,report:true}),signal:controller.signal});
     if(!response.ok)throw Error(String(response.status));
     const {result}=await response.json();
     if(result.week!==data.week)throw Error("week");
     if(active.current===controller)setReport(result);
   }catch(e){
     if(active.current===controller)warn(e instanceof Error&&e.message==="429"?
       "조회 한도에 도달했습니다(429). 잠시 후 다시 시도하세요.":e instanceof Error&&e.message==="week"?
       "측정 주가 바뀌었습니다. 화면을 새로고침해 주세요.":"출처를 확인하지 못했습니다. 연결 상태를 확인하고 다시 시도하세요.");
   }finally{
     clearTimeout(timer);clearTimeout(deadline);
     if(active.current===controller){busy(false);delay(false)}
   }
 }
 function close(){
   active.current?.abort();active.current=null;setReport(null);busy(false);warn("");setTerm("");
 }
 const first=report?.domains[0];
 return <div className="shopLookup">
  <form role="search" aria-label="내 샵 언급과 출처 확인" onSubmit={e=>{e.preventDefault();void run(query)}}>
   <Search size={16} aria-hidden="true"/>
   <input maxLength={80} type="search" value={query} onChange={e=>{setQuery(e.target.value);if(term||error)close()}}
    aria-label="내 샵 또는 브랜드명" placeholder="내 샵 또는 브랜드명" autoComplete="off"/>
   <button type="submit">언급 확인</button>
  </form>
  {(loading||error||report)&&<section aria-label="내 샵 언급과 인용 출처" className="shopReport">
   <button className="closeReport" onClick={close} aria-label="분석 닫기"><X size={18}/></button>
   {loading&&<p role="status">{slow?"응답이 지연되고 있습니다. 같은 주에 집계된 출처를 확인하고 있어요.":"가게명과 인용 출처를 확인하고 있습니다."}</p>}
   {error&&<div role="alert">{error} <button className="link" onClick={()=>void run(term)}>다시 시도</button></div>}
   {report&&<div className="reportContent" aria-live="polite">
    <div className="direct">
     <p>{live?"GenRank 실측":"가상 데이터"} · {report.week} 시작 주</p>
     <h2>{report.name} 직접 언급 <strong>{report.direct}건</strong></h2>
     <p>이 분류에서 확인한 <a href={sourceURL(dept)} target="_blank" rel="noreferrer">유효 답변 {report.total}건 ↗</a> 중 가게명이나 등록된 별칭이 나온 답변입니다.</p>
     {report.slug?<a href={brandURL(report.slug)} target="_blank" rel="noreferrer">{report.official} 원문 {report.mentions4w!=null?"· 분류 내 최근 4주 "+report.mentions4w+"회":""} <ExternalLink size={13}/></a>:<p>일치하는 등록 브랜드가 없어 입력한 이름으로만 셌습니다.</p>}
    </div>
    <div className="concentration">
     <p>상위 {report.expected}곳 중 {report.leaders}곳의 인용 내역 · {report.week} 시작 주 기준 최근 4주</p>
     {first?<><h2>{first.domain}에 인용 <strong>{(100*first.answers/report.denominator).toFixed(1)}%</strong></h2>
      <p>{first.answers}건 / 총 {report.denominator}건 · 브랜드별로 인용한 답변 수를 도메인마다 더했습니다. 한 답변이 여러 번 포함될 수 있습니다.</p>
      <div className="advice"><b>먼저 해볼 일</b> {suggestion(first.domain,product)}</div>
      <details><summary>상위 인용처와 GenRank 원문</summary>{report.domains.map(d=>
       <div className="domain" key={d.domain}><b>{d.domain} · {d.answers}건</b>
        <div>{d.entities.map(e=><a key={e.slug} href={brandURL(e.slug)} target="_blank" rel="noreferrer">{e.name} {e.answers}건 ↗</a>)}</div></div>)}</details>
     </>:<p>같은 주차의 인용 자료가 없어 비율을 계산하지 않았습니다.</p>}
     {report.leaders<report.expected&&<p role="status">{report.limited?"조회 한도(429)로 일부를 제외했습니다.":"같은 주의 자료를 확인한 브랜드만 포함했습니다."} <button className="link" onClick={()=>void run(term)}>다시 시도</button></p>}
    </div>
   </div>}
  </section>}
 </div>
}
