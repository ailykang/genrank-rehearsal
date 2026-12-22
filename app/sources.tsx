import {brandURL} from "../lib/catalog";
import type {Profile} from "../lib/brands";
export function Sources({info}:{info:Profile}){
 const bots=Object.entries(info.crawlers??{});
 return <div className="sources">
 <p>{info.sources.length?info.sources.map(s=><span key={s.domain}><a href={brandURL(info.slug)} target="_blank" rel="noreferrer">{s.domain} · {s.answers}건 · {s.surfaces}곳 ↗</a>{" "}</span>):"인용한 도메인 정보가 없습니다."}</p>
 {info.pages.length>0&&<p>{info.pageWeek} 시작 주 {info.pages.map(p=>new URL(p.url).hostname.endsWith(".example")?<span key={p.url}>{new URL(p.url).hostname} · 가상 인용 페이지 {p.answers}건</span>:<a href={p.url} rel="noreferrer" target="_blank" key={p.url}>{new URL(p.url).hostname} 인용 페이지 {p.answers}건 ↗ </a>)}</p>}
 <p>{info.host??"공식 사이트 미등록"} · 외부에서 연결한 도메인 {info.links==null?"미확인":info.links.toLocaleString("ko-KR")+"개"}</p>
 {info.linkNames.length>0&&<p>연결한 곳 {info.linkNames.join(" · ")}</p>}
 <p>검색 로봇 접근 {bots.length?bots.map(([bot,state])=>bot+" "+(state==="open"?"허용":state==="partial"?"일부 허용":state==="closed"?"차단":"미확인")).join(" · "):"미확인"}</p>
 {info.partial&&<small>일부 항목만 가져왔습니다.</small>}
 </div>
}
