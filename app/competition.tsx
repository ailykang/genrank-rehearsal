"use client";
import {useState} from "react";
import {Search,ExternalLink} from "lucide-react";
import {brandURL,sourceURL} from "../lib/catalog";
import {mockProfile,type Profile} from "../lib/brands";
import type {Reading} from "../lib/shop";
import {Sources} from "./sources";

type Result=Profile|"loading"|"error"|null;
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
   update("loading");
   try{
    const r=await fetch("/api/compare",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:dept,name,auto})});
    if(!r.ok)throw Error();
    update((await r.json()).result);
   }catch{update("error")}
 }
 const search=()=>{
   const names=[...new Set(query.split(/[,，]/).map(s=>s.trim()).filter(Boolean))];
   if(!names.length||names.length>3||names.some(s=>s.length>60)){warn("브랜드 이름을 쉼표로 구분해 1~3개 입력하세요.");return}
   warn("");setExtra(names);for(const n of names)void get(n,false);
 };
 return <section className="paper competition" id="competitors"><div className="line"><h2>경쟁 브랜드 비교</h2><a href={sourceURL(dept)} target="_blank" rel="noreferrer">출처: GenRank.com <ExternalLink size={14}/></a></div>
 <p>{data.week} 시작 주 · {live?"분류별 종합 순위":"체험용 순위와 가상 인용 예시"} · 함께 인용한 출처만으로 추천 이유를 단정할 수 없습니다.</p>
 <p>브랜드를 쉼표로 구분해 최대 3개까지 추가할 수 있어요.</p>
 <form onSubmit={e=>{e.preventDefault();search()}}><input aria-label="경쟁 브랜드" value={query} onChange={e=>change(e.target.value)} placeholder="예) 다이슨, 삼성전자" maxLength={182}/><button className="btn"><Search size={17}/>직접 비교</button></form>
 {issue&&<p role="alert">{issue}</p>}
 {extra.length>0&&<button className="link" onClick={()=>{setExtra([]);change("");warn("")}}>직접 입력 지우기</button>}
 {!top.length&&<p>이번 주 순위가 없습니다.</p>}
 <div className="compare">{[...extra.map(name=>({name,auto:false})),...top.map(t=>({name:t.name,auto:true}))].map(({name,auto})=>{
  const leader=top.find(t=>t.name===name);
  const res=result.has(name)?result.get(name):!live?mockProfile(name,dept):undefined;
  const info=typeof res==="object"&&res?res:null;
  const slug=info?.slug??leader?.slug;
  const rank=leader?.rank??info?.rank;
  return <div className="rival" key={String(auto)+name}>
    <div className="rivalTitle"><span className="tag">{auto?rank+"위":"직접 입력"+(rank?" · "+rank+"위":"")}</span>
    <b>{info?.name??name}</b>{leader?.previous_rank!=null&&leader.previous_rank!==leader.rank&&<small className="rank">{leader.previous_rank}위 → {leader.rank}위</small>}
    {slug&&(!live || leader || data.leaders?.some(l=>l.slug===slug))&&<a href={"/brand/"+encodeURIComponent(slug)+"?dept="+dept}>상세</a>}</div>
    <div>{info?<details open={!auto}><summary>{info.sources[0]?.domain??"인용 내역"} · {info.sources[0]?info.sources[0].answers+"건 · ":""}출처 보기</summary><Sources info={info}/>{info.week&&<small>최근 완료 주 {info.week}</small>}</details>
    :res===null?<p>{live?"일치하는 이름이 없습니다.":"예시에 없는 브랜드입니다."}</p>:res==="loading"?<p role="status">출처 확인 중…</p>:<button className="link" onClick={()=>get(name,auto)}>{res==="error"?"조회 지연 · 잠시 뒤 다시 확인":"인용 출처 보기"}</button>}</div>
    {slug&&<a href={brandURL(slug)} target="_blank" rel="noreferrer">GenRank.com ↗</a>}
  </div>})}</div></section>
}
