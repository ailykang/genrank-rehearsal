import { useId } from "react";
import type {Product} from "../lib/shop";
import { ProductArt } from "./illustrations";
import { channels } from "../lib/catalog";

export function Logo(){
 return <a className="logo" href="/"><svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
 <rect x="1" y="1" width="34" height="34" rx="10" fill="#007560"/><path fill="white" d="M8 17h20v11H8z"/>
 <path d="M11 8h14l5 8a4 4 0 0 1-8 0 4 4 0 1 1-8 0 4 4 0 1 1-8 0Z" fill="#9ff1c5" stroke="#007560" strokeWidth="1.5"/>
 <path d="M16 8h4l2 8a4 4 0 0 1-8 0Z" fill="white"/><path fill="#007560" d="M16 22h5v7h-5z"/></svg>품절 리허설</a>
}
export function Channel({name}:{name:string}){
 const token=name.toLowerCase().replace(/[\s_·-]/g,"");
 const fallback=token.includes("chatgpt")?0:token.includes("claude")?1:token.includes("gemini")?2:
  /google|구글/.test(token)?3:/naver|네이버/.test(token)?(/tab|탭/.test(token)?5:4):-1;
 const i=channels.includes(name)?channels.indexOf(name):fallback;
 return <span className="channel"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24">
 {i===0?Array.from({length:6},(_,j)=><path key={j} transform={"rotate("+j*60+" 12 12)"} d="M12 16 6 12.6V6.9C6 1 14-1 17.2 4.8" fill="none" stroke="#163832" strokeWidth="1.9"/>)
 :i===1?Array.from({length:12},(_,j)=><path key={j} stroke="#ca5628" strokeWidth="2.5" transform={"rotate("+j*30+" 12 12)"} d={j%2?"M12 2v10":"M12 0v12"}/>)
 :i===2?<path d="M12 0Q13 11 24 12Q13 13 12 24Q11 13 0 12Q11 11 12 0" fill="#4874e5"/>
 :i===3?<><circle cx="12" cy="12" r="8.8" fill="none" stroke="#3780ec" strokeWidth="4" strokeDasharray="48 8"/><path d="M3.5 9A9 9 0 0 1 18 5" stroke="#dc4739" strokeWidth="4" fill="none"/><path d="M4 16Q9 25 18 19" fill="none" stroke="#289f56" strokeWidth="4"/><path d="M12 12h10" stroke="#3780ec" strokeWidth="4"/></>
 :i>=4?<><rect width="24" height="24" rx={i===4?5:12} fill="#008f50"/><path fill="#fff" d="M5 5h5l4 7V5h5v14h-5l-4-7v7H5z"/></>:<circle cx="12" cy="12" r="8" fill="#247461"/>}
 </svg>{name}</span>
}
export function Art({item}:{item:Product}){
 const id="a"+useId().replace(/\W/g,"");
 if(!["공기청정기","제습기","선풍기","가습기","난방기"].includes(item.kind))return <ProductArt item={item}/>;
 const fan=item.kind==="선풍기",wide=item.kind==="제습기";
 return <svg className="product-art" aria-hidden="true" viewBox="0 0 224 152">
 <defs><linearGradient id={id}><stop stopColor="#a6b6b7"/><stop offset=".3" stopColor="white"/><stop offset=".65" stopColor="#e6ebec"/><stop offset="1" stopColor="#87989d"/></linearGradient></defs>
 <ellipse cx="115" cy="138" rx="68" ry="8" fill="#173b35" opacity=".09"/>
 {fan?<g fill={"url(#"+id+")"}><ellipse cx="112" cy="132" rx="43" ry="9"/><rect x="106" y="50" width="12" height="80"/><circle cx="112" cy="55" r="49"/><circle cx="112" cy="55" r="43" fill="#859398"/>{Array.from({length:25},(_,j)=><path key={j} d="M112 12v86" stroke="#e9f2f2" strokeWidth="2.3" transform={"rotate("+j*7.2+" 112 55)"}/>)}<circle cx="112" cy="55" r="12"/></g>:
 <g transform={wide?"translate(-26 6) scale(1.24 .94)":"translate(0 0)"}><rect x="71" y="21" width="82" height="118" rx="18" fill={"url(#"+id+")"}/><ellipse cx="112" cy="26" rx="40" ry="11" fill="#c9d1d3"/><ellipse cx="112" cy="26" rx="34" ry="8" fill="#364449"/>
 <rect x="98" y="47" width="28" height="10" rx="5" fill="#384743"/><circle cx="106" cy="52" r="2" fill="#7de4c6"/>{Array.from({length:12},(_,i)=><path key={i} d={"M78 "+(70+i*5)+"q32 7 68 0"} stroke={item.kind==="난방기"?"#c6814a":"#899599"} strokeWidth="2.4" strokeDasharray="2 3"/>)}</g>}
 </svg>
}
