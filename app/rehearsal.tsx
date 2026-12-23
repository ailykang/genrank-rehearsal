"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {ArrowRight, BellRing, CalendarDays, Check, ChevronDown, CircleHelp, Download, ExternalLink, FolderOpen, Info, Link2, ListOrdered, RefreshCw, Save, Trash2, Undo2, Upload, X} from "lucide-react";
import {aliasTerms,normal,type Product,type Reading} from "../lib/shop";
import {brandSlugs,brandURL,catalog,departments,seasons,sourceURL} from "../lib/catalog";
import {download,maxBytes,parseStock,stockCSV} from "../lib/csv";
import {analyzeOutageQuestions} from "../lib/insights";
import {buildDiscovery,nextWeekStartISO,prioritizeByCondition,type ExternalContext} from "../lib/external-context";
import {applyShareQuery,correctDept,delta,encodeShareQuery,exportGuide,guide,nameOf,startBoard,swap,validate,type Board,type Guide} from "../lib/planner";
import {Art,Channel,Logo} from "./visuals";
import {Competition} from "./competition";

type Draft={id:string;title:string;time:string;board:Board};
type RecheckNote={savedAt:string;week:string;nextDate:string;month:number;scoreLabel:string};
const titles={upload:"재고 CSV 업로드",save:"진열안 임시저장",drafts:"저장한 진열안",help:"사용 가이드",calc:"예상치는 어떻게 계산하나요?",reserve:"대체 재고",questions:"품절되면 빠지는 손님 질문"};
type Popup=keyof typeof titles;
const cash=(n:number)=>n.toLocaleString("ko-KR")+"원";

function nextMonthFirstLabel(){
  const now=new Date();
  const next=new Date(now.getFullYear(),now.getMonth()+1,1);
  return `${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,"0")}-01`;
}

function genrankLinkForProduct(p:Product,data:Reading,dept:string){
  const terms=aliasTerms(p.brand);
  const matched=data.leaders?.find(l=>{
    const n=normal(l.name);
    if(terms.has(n))return true;
    for(const t of terms)if(t.length>=2&&(n.startsWith(t)||t.startsWith(n)))return true;
    return false;
  });
  if(matched?.slug)return brandURL(matched.slug);
  const fallbackSlug=brandSlugs[p.brand];
  return fallbackSlug?brandURL(fallbackSlug):sourceURL(dept);
}

export default function Rehearsal({dept,data,external}:{dept:string;data:Reading;external:ExternalContext}){
 const [b,setBoard]=useState(()=>startBoard(dept,external.today.month));
 const [history,stack]=useState<Board[]>([]);
 const [ready,activate]=useState(false);
 const [drafts,list]=useState<Draft[]>([]);
 const [recheck,setRecheck]=useState<RecheckNote|null>(null);
 const [copied,setCopied]=useState(false);
 const [reloading,setReloading]=useState(false);
 const [popup,open]=useState<Popup|null>(null);
 const [msg,tell]=useState("");
 const [warning,alertUser]=useState("");
 const [error,warn]=useState("");
 const [name,rename]=useState("");
 const [asked,ask]=useState("");
 const dialog=useRef<HTMLDialogElement>(null);
 const storage="genrank.v2."+dept;
 const recheckKey="genrank.recheck."+dept;
 const g=useMemo(()=>guide(b,data,dept),[b,data,dept]);
 const outage=useMemo(()=>analyzeOutageQuestions(g,data),[g,data]);
 const {season,ordinary,current,loss,after}=g;
 const deptName=departments.find(d=>d.key===dept)!.title;
 const live=data.mode==="live";
 const picked=g.rows.filter(r=>r.active);
 const sample=catalog(dept).stock;
 const discovery=useMemo(()=>buildDiscovery(g,data,external),[g,data,external]);
 const cond=discovery.conditionFocus;
 const outcomeItems=useMemo(()=>prioritizeByCondition(outage.items,cond.matchedSlugs),[outage.items,cond.matchedSlugs]);
 const nextWeek=nextWeekStartISO(external.today.iso);
 const leadOut=b.out.includes(discovery.targetSku);

 const max=Math.max(current.total,loss.total,after.total,ordinary,1);
 useEffect(()=>{
  try{
   const auto=localStorage.getItem(storage);
   const initial=auto?validate(JSON.parse(auto),dept):startBoard(dept,external.today.month);
   const restored=applyShareQuery(initial,location.search,dept);
   if(restored.shared){
    window.history.replaceState(null,"",location.pathname);
    tell("공유 링크의 진열 조건을 불러왔습니다.");
   }
   setBoard(restored.board);
   const saved:Draft[]=JSON.parse(localStorage.getItem(storage+".drafts")??"[]");
   list(saved.map(d=>{if(typeof d.title!=="string"||typeof d.time!=="string"||typeof d.id!=="string")throw Error();
    return {...d,board:validate(d.board,dept)}}));
   const noteRaw=localStorage.getItem(recheckKey);
   if(noteRaw){
    const parsed=JSON.parse(noteRaw) as RecheckNote;
    if(parsed&&typeof parsed.nextDate==="string"&&typeof parsed.week==="string")setRecheck(parsed);
   }
  }catch{alertUser("일부 저장 내용을 열지 못했습니다. 이 창에서는 CSV로 보관해 주세요.");return}
  activate(true);
 },[dept,storage,recheckKey,external.today.month]);
 useEffect(()=>{
  if(!ready)return;
  try{localStorage.setItem(storage,JSON.stringify(b));alertUser("")}
  catch{alertUser("자동 저장할 공간이 없습니다. CSV로 보관해 주세요.")}
 },[b,ready,storage]);
 useEffect(()=>{if(popup){dialog.current?.showModal()}else dialog.current?.close()},[popup]);
 function show(p:Popup){
   ask("");warn("");rename(b.month+"월 "+g.occasion+" "+String.fromCharCode(65+drafts.length%26)+"안");open(p);
 }
 function edit(next:Board,message=""){
   stack(prev=>[...prev.slice(-14),b]);setBoard(next);tell(message);
 }
 function undo(){
   if(history.length){setBoard(history[history.length-1]);stack(history.slice(0,-1));tell("직전 진열안으로 되돌렸습니다.")}
 }
 function save(next:Draft[]){
   if(!ready){warn("이 브라우저에는 저장할 수 없습니다.");return false}
   try{localStorage.setItem(storage+".drafts",JSON.stringify(next));list(next);return true}
   catch{warn("저장 공간이 부족합니다. CSV로 보관해 주세요.");return false}
 }
 function toggleRecheck(){
   if(!ready)return;
   try{
    if(recheck){
      localStorage.removeItem(recheckKey);
      setRecheck(null);
      tell("다음 달 재점검 기준일을 해제했습니다.");
    }else{
      const next:RecheckNote={
        savedAt:new Date().toLocaleDateString("ko-KR"),
        week:data.week,
        nextDate:nextMonthFirstLabel(),
        month:b.month,
        scoreLabel:delta(current.total,ordinary),
      };
      localStorage.setItem(recheckKey,JSON.stringify(next));
      setRecheck(next);
      tell(`다음 달 1일(${next.nextDate}) 재점검 기준을 이 브라우저에 저장했습니다.`);
    }
   }catch{alertUser("재점검 기준일을 저장하지 못했습니다.")}
 }
 async function copyShareLink(){
   const url=location.origin+location.pathname+encodeShareQuery(b);
   try{
    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(url);
    setCopied(true);
    tell("현재 월·품절·진열 순서가 담긴 공유 링크를 복사했습니다.");
    setTimeout(()=>setCopied(false),2400);
   }catch{
    window.history.replaceState(null,"",location.pathname+encodeShareQuery(b));
    tell("주소창 URL에 현재 진열 조건을 반영했습니다. 그대로 복사해 공유하세요.");
   }
 }
 function retryLive(){
   setReloading(true);
   location.reload();
 }
 async function upload(f?:File){
  if(!f)return;
  try{
   if(f.size>maxBytes||!f.name.toLowerCase().endsWith(".csv"))throw Error("1MB 이하의 CSV를 선택하세요.");
   const rows=parseStock(await f.text());
   if(!correctDept(rows,dept))throw Error("상품 유형을 확인한 뒤 해당 분류에서 올려 주세요.");
   if(dialog.current?.open){edit({...startBoard(dept,b.month,rows,f.name),event:b.event,boost:b.boost},"재고를 교체했습니다.");open(null)}
  }catch(e){warn(e instanceof Error?e.message:"파일을 읽을 수 없습니다.")}
 }
 function toggle(s:string){
   edit({...b,out:b.out.includes(s)?b.out.filter(t=>t!==s):[...b.out,s]},"");
 }
 function replace(row:Guide["rows"][number]){
   if(row.pick){const next=swap(b,row);edit(next,row.p.brand+" 대신 "+nameOf(row.pick)+" 진열 중 · 교체 후 평소 대비 "+delta(guide(next,data,dept).available.total,ordinary));}
 }
 const downloadPlan=()=>download("2027-"+b.month+"월-진열안.csv",exportGuide(b,g,data));
 const kpis=[["현재 진열",current.total],["품절되면",loss.total],["교체하면",after.total]] as const;

 return <>
 <header><div className="wrap nav"><Logo/><nav><a href="#board">품절 리허설</a><a href="#competitors">경쟁 브랜드</a></nav>
 <div className="tools"><button onClick={()=>show("help")} aria-label="사용 가이드"><CircleHelp size={19}/></button>
 <button onClick={()=>show("drafts")}><FolderOpen size={18}/>저장함 {drafts.length}</button>
 <button className="btn" onClick={()=>show("save")}><Save size={16}/>임시저장</button></div></div></header>

 <main className="wrap">
 <div className="hero line">
  <div>
   <div className="eyebrow">
    <span className={live?"tag liveTag":"tag"}>{live?"API 실측":"체험용 예시"}</span>
    {data.week} 시작 주 · <a href={sourceURL(dept)} target="_blank" rel="noreferrer">출처: GenRank.com ↗</a>
   </div>
   <h1>행사 D-14 품절 리허설</h1>
   <p className="heroLead">자사몰·스마트스토어 MD가 다음 달 시즌 행사 2주 전 밤 — 주력 상품 재고가 바닥났을 때, 어떤 교체 조합이 실제 AI 추천 질문을 지켜내는지 3분 안에 미리 돌려보는 시뮬레이터입니다.</p>
   <div className="revisitStrip" aria-label="저장·재점검·공유 빠른 실행">
    {drafts.length>0?(
     <button className="stripBtn primary" onClick={()=>show("drafts")}>
      <FolderOpen size={14}/>임시저장 {drafts.length}건 이어서 보기
     </button>
    ):(
     <button className="stripBtn primary" onClick={()=>show("save")}>
      <Save size={14}/>내 진열안 저장해 두기
     </button>
    )}
    <button className={recheck?"stripBtn checked":"stripBtn"} aria-pressed={!!recheck} onClick={toggleRecheck}>
     <BellRing size={14}/>
     {recheck
      ? recheck.week!==data.week
       ? `새 주차(${data.week}) 갱신됨`
       : `${recheck.nextDate} 재점검 예약됨`
      : `다음 달 1일(${nextMonthFirstLabel()}) 재점검`}
    </button>
    <button className="stripBtn" onClick={()=>void copyShareLink()}>
     <Link2 size={14}/>{copied?"링크 복사됨 ✓":"결과 링크 공유"}
    </button>
   </div>
  </div>
  <div className="actions">
   <button className="btn" onClick={()=>show("upload")}><Upload size={16}/>재고 CSV 업로드</button>
   <button className="btn solid" onClick={downloadPlan}><Download size={17}/>진열안 CSV</button>
  </div>
 </div>

 {/* 안정성 상태 UI: 느린 응답 / 429·네트워크 오류 / 빈 응답 */}
 {reloading&&(
  <div role="status" aria-live="polite" className="loadingBar paper">
   <span className="skeletonBar"/>
   <span>GenRank 최신 실측 데이터를 불러오는 중입니다.</span>
  </div>
 )}
 {data.mode==="fallback"&&(
  <div role="alert" className="error retryBar">
   <span>GenRank API 요청이 지연(429 한도 초과 또는 네트워크 오류)되어 체험용 예시로 전환했습니다. 잠시 뒤 다시 시도해 주세요.</span>
   <button className="btn miniBtn" onClick={retryLive}><RefreshCw size={14}/>실측 다시 불러오기</button>
  </div>
 )}
 {data.answers.length===0&&(
  <div role="status" className="error retryBar">
   <span>이번 주 유효한 AI 질문 응답이 비어 있습니다(0건). 분류를 바꾸거나 잠시 뒤 다시 확인해 주세요.</span>
   <button className="btn miniBtn" onClick={retryLive}><RefreshCw size={14}/>새로고침</button>
  </div>
 )}
 {warning&&<p className="error" role="alert">{warning}</p>}

 {/* 오늘 실측 발견 1줄 + 즉시 품절 시험 (above the fold) */}
 <section className="discoveryBar paper" aria-label="오늘 실측 발견">
  <div className="discoveryHead">
   <span className="factBadge">{discovery.badge}</span>
   <time dateTime={external.today.iso}>{external.today.label}</time>
   <span className="discoveryChip">{discovery.weatherLine}</span>
   {discovery.holidayLine&&<span className="discoveryChip">{discovery.holidayLine}</span>}
  </div>
  {/* orig_3: 날씨·공휴일 조건 → 우선 질문군 → 품절 결과 인과 2줄 + 휴리스틱 규칙 고지 */}
  <p className="discoveryCond">{cond.summaryLine}</p>
  <p className="discoveryLine">{cond.resultLine}</p>
  <p className="condRuleNote">{cond.ruleNote}</p>
  {discovery.firstQuestion&&(
   <p className="discoveryQuestion">가장 먼저 끊기는 AI 추천 질문:{" "}
    <a href={"/question/"+encodeURIComponent(discovery.firstQuestion.slug)+"?dept="+dept}>“{discovery.firstQuestion.question}”</a>
    <span> · 영향 답변 {discovery.firstQuestion.lostAnswers}건</span>
   </p>
  )}
  <div className="discoveryActions">
   <button className="btn solid" disabled={!discovery.targetSku} aria-pressed={leadOut} aria-label={leadOut?"품절 해제":discovery.targetName+" 품절 시험"} onClick={()=>toggle(discovery.targetSku)}>
    {leadOut?"품절 해제":"지금 품절 시험"}
   </button>
   <a className="btn" href="#outcome">영향 질문 {discovery.brokenQuestions}개 보기 ↓</a>
  </div>
  <p className="discoveryCtx">{discovery.conditionLine} · <a className="cardSource" href={sourceURL(dept)} target="_blank" rel="noreferrer">GenRank 실측 질문 원문 ↗</a></p>
 </section>

 {/* 주인공 섹션: 품절 영향 리허설 결과 (Before -> After 실제 질문 기반) */}
 <section className="rehearsalOutcome paper" id="outcome" aria-label="품절 영향 리허설 결과">
  <div className="outcomeTop">
   <div className="insightTitleRow">
    <span className="factBadge">{live?"GenRank 실측 질문 리허설":"체험 질문 리허설"}</span>
    <h2>품절 영향 리허설 결과 (Before → After)</h2>
   </div>
   <div className="outcomeCounters" aria-live="polite">
    <span className={outage.brokenQuestionCount>0?"tag amber":"tag"}>
     사라지는 질문 <b>{outage.brokenQuestionCount}개</b>
    </span>
    <span className="tag">
     교체로 지켜지는 질문 <b>{outage.savedQuestionCount}개</b>
    </span>
    <a className="cardSource" href={sourceURL(dept)} target="_blank" rel="noreferrer">GenRank 분류 원문 ↗</a>
   </div>
  </div>
  <p className="outcomeHeadline">{outage.headline}</p>
  {outage.items.length>0&&(
   <ul className="outcomeQList">
    {outcomeItems.slice(0,4).map(item=>{
     const condFirst=cond.matchedSlugs.includes(item.slug);
     return <li className={condFirst?"outcomeQItem condItem":"outcomeQItem"} key={item.slug||item.question}>
      <span className={item.saved?"tag":"tag amber"}>
       {outage.brokenQuestionCount===0?"노출 유지":item.saved?"교체로 지킴 ✓":"대체 없음 · 노출 끊김"}
      </span>
      {item.slug?(
       <a className="outcomeQLink" href={"/question/"+encodeURIComponent(item.slug)+"?dept="+dept}>
        “{item.question}”
       </a>
      ):(
       <span className="outcomeQLink">“{item.question}”</span>
      )}
      <span className="outcomeQMeta">
       {condFirst?"오늘 조건 우선 · ":""}{item.lostAnswers>0?`영향 답변 ${item.lostAnswers}건`:`관련 답변 ${item.savedAnswers}건`}
      </span>
      <a className="cardSource" href={item.genrankSlug?"https://www.genrank.com/ko-kr/q/"+encodeURIComponent(item.genrankSlug):sourceURL(dept)} target="_blank" rel="noreferrer">
       GenRank ↗
      </a>
     </li>
    })}
   </ul>
  )}
  <small className="insightBasis">{outage.basisLine} · {discovery.basisLine} · 위 질문 목록은 <b>실측 응답 근거</b>이며, 아래 유입 지수(%)는 <b>품절 시뮬레이션(가정)</b>입니다.</small>
 </section>

 {/* 2027 마케팅 달력 */}
 <section className="calendar paper" aria-label="2027년 마케팅 달력">
 <div className="monthline"><b><CalendarDays size={19}/>2027년</b><div className="months">{seasons.map(s=><button aria-pressed={s.month===b.month} key={s.month} onClick={()=>edit({...b,month:s.month,event:false})}>{s.month}월</button>)}</div></div>
 <div className="season"><div className="dateArt" aria-hidden="true"><i/>{String(b.month).padStart(2,"0")}</div><div className="seasonText"><div className="occasions" role="group" aria-label="이달의 행사">
 {[season.name,season.event].map((title,i)=><button key={title} aria-pressed={Number(!!b.event)===i} onClick={()=>edit({...b,event:i===1})}>{title}</button>)}</div><p>{season.keywords}</p></div>
 <label className="select"><select aria-label="상품 분류" value={dept} onChange={e=>{location.assign("/category/"+e.target.value+"?month="+b.month+"&event="+Number(!!b.event))}}>{departments.map(d=><option key={d.key} value={d.key}>{d.title}</option>)}</select><ChevronDown size={16}/></label>
 </div>
 <div className="seasonFocus"><span><b>{g.occasion}</b>에 살펴볼 {g.focus} 재고</span>
 {g.featured.length?<strong>{[...new Set(g.featured.map(p=>p.brand))].slice(0,3).join(" · ")}</strong>:<span>AI 답변에 나온 재고가 없어요.</span>}
 <div className="seasonFocusLinks">
  <a href={"/category/"+g.theme.key}>{g.theme.title} 쪽도 보기 <ArrowRight size={14}/></a>
  <a href={sourceURL(g.theme.key)} target="_blank" rel="noreferrer">GenRank 시즌 원문 <ExternalLink size={13}/></a>
 </div></div>
 </section>

 {/* 핵심 2단 워크스페이스: 품절 토글 -> 대체 시뮬레이션 */}
 <div className="workspace" id="board">
 <section className="paper shelf">
 <div className="line sectionHead"><div><h2>우리 가게 진열판</h2><p>{b.file||"샘플 재고"} · 진열 {b.order.length}개 <button className="link" onClick={()=>show("reserve")}>대체 재고 {g.reserves.length}개 보기</button></p></div>
 <div className="tools"><button disabled={!history.length} onClick={undo}><Undo2 size={16}/>되돌리기</button>
 <button onClick={()=>edit({...startBoard(dept,b.month),event:b.event},"샘플 재고로 돌아왔습니다.")}>초기화</button></div></div>
 <div className="suggest"><ListOrdered size={22}/><div><b>{g.recommended[0].priority?nameOf(g.recommended[0].p)+"부터 진열하세요":"진열 순서를 정할 자료가 부족해요"}</b>
 <p>{g.changed?"추천 배치 시 평소 대비 "+delta(g.sortedScore,ordinary)+" 예상":"현재 순서를 유지하세요"}<span className="assume"> · [시뮬레이션 가정] {g.focus} 수요 +{b.boost}%</span></p></div>
 <button className="btn solid" disabled={!g.changed} onClick={()=>edit({...b,order:g.newOrder},"추천 순서대로 배치했습니다.")}>{g.changed?"이 순서대로 바로 배치":"추천 순서 적용 중"}<Check size={15}/></button></div>
 <div className="notice" role="status">{msg||"상품을 눌러 품절 상황을 시험하세요. 위 Before → After 질문 변화가 바로 갱신됩니다."}</div>
 <div className="pickArea"><a className="quick" href="#impact" aria-label="평소 대비 예상치와 대체 상품 보기"><span>평소 대비 예상 지수 <ArrowRight size={14}/></span>{kpis.map(([title,n])=><span key={title}>{title}<b>{delta(n,ordinary)}</b></span>)}</a>
 <ol className="products">{g.rows.map(({p,i,share})=>{
 const chosen=b.out.includes(p.sku),place=g.newOrder.indexOf(p.sku)+1;
 const brandHref=genrankLinkForProduct(p,data,dept);
 return <li key={p.sku} className="productCell"><button className={"product"+(chosen?" chosen":"")} aria-pressed={chosen} onClick={()=>toggle(p.sku)}>
 <span className="picture"><span className="pos">{i+1}</span><Art item={p}/><span className="flag">{chosen?"품절 취소":"가상 품절"}</span></span>
 <span className="caption"><span className="maker">{p.brand}<span className="rank">{place===i+1?place+"번 유지":i+1+" → "+place+"번"}</span></span>
 <strong>{p.model}</strong><small>{cash(p.price)} · 재고 {p.stock}개</small>
 <span className="contrib"><span>가게 기여도</span><b>{share.toFixed(1)}%</b></span></span>
 </button><a className="productSourceLink" href={brandHref} target="_blank" rel="noreferrer">GenRank {p.brand} 데이터 ↗</a></li>})}</ol></div>
 <details className="order"><summary>추천 순서와 품절 시 다음 상품</summary>{g.recommended.map(({p,pick},i)=><p key={p.sku}>{i+1}. {nameOf(p)} → {pick?nameOf(pick):"대체 후보 없음"}</p>)}</details>
 </section>

 <aside><section className="impact" id="impact">
 <div className="line"><div className="impactTitleWrap"><span className="simBadge">품절 시뮬레이션 · 가정 수치</span><h2>예상 AI 추천 유입 지수</h2></div><button aria-label="계산 방법" onClick={()=>show("calc")}><Info size={19}/></button></div>
 <p>{g.preview?"첫 상품이 품절된다면":picked.length+"개 품절을 가정하면"} · 평소 진열을 100으로 계산</p>
 <div className="chart" aria-live="polite">{kpis.map(([label,n])=><div className="meter" key={label}><div className="line"><span>{label} <small className="indexValue">{ordinary>0?(n/ordinary*100).toFixed(1):"—"}</small></span><b>{delta(n,ordinary)}</b></div><div className="track"><i style={{width:n/max*100+"%"}}/></div></div>)}</div>
 <div className="vsNow">지금과 비교하면 <strong>품절 {delta(loss.total,current.total)} · 교체 {delta(after.total,current.total)}</strong></div>
 <div className="footnote">{live?"GenRank 실측 답변과 순위":"가상 AI 답변과 순위"}에 진열 가중치를 얹은 시뮬레이션 비교용 수치예요. 실제 방문자 수나 가게 언급 횟수는 집계하지 않아요. <a className="sourceLight" href={sourceURL(dept)} target="_blank" rel="noreferrer">출처: GenRank.com ({data.week} 시작 주) ↗</a></div>
 <label className="factor">{g.focus} 수요가 평소보다<select value={b.boost} onChange={e=>edit({...b,boost:Number(e.target.value)})}>{[0,10,20,30,50].map(n=><option key={n} value={n}>{n===0?"같다면":n+"% 늘면"}</option>)}</select></label>
 </section>

 <section className="paper swaps"><div className="line"><h2>품절되면 뭘 올릴까요?</h2><a className="cardSource" href={sourceURL(dept)} target="_blank" rel="noreferrer">GenRank 분류 원문 ↗</a></div>
 {picked.map(r=>{
  const pickHref=r.pick?genrankLinkForProduct(r.pick,data,dept):sourceURL(dept);
  return <div className="swap" key={r.p.sku}>
   <div className="line"><span className="old">{nameOf(r.p)}</span><span className={r.pick?"tag":"tag amber"}>{r.pick?"대체 상품 있음":"대체 후보 없음"}</span></div>
   {r.pick?<><div className="next"><Art item={r.pick}/><div><b>{nameOf(r.pick)}</b><p>{cash(r.pick.price)} · 재고 {r.pick.stock}개</p>
   <small>{r.pick.rank?"분류 "+r.pick.rank+"위 · ":""}관련 답변 {r.pick.hits.length}건 · <a href={pickHref} target="_blank" rel="noreferrer">GenRank {r.pick.brand} ↗</a></small></div></div>
   <button className="btn outline" onClick={()=>replace(r)}><RefreshCw size={15}/>이 상품으로 바로 교체</button></>:<p>같은 유형 중 AI 답변에 나온 대체 재고가 없습니다.</p>}
  </div>})}
 <button className="line detailLink" onClick={()=>show("questions")}>품절되면 빠지는 손님 질문 {new Set(g.gaps.map(i=>data.answers[i].question)).size}개 <ArrowRight size={16}/></button>
 </section>

 <section className="paper evidence"><div className="line"><h2>살펴본 AI 답변</h2><a className="cardSource" href={sourceURL(dept)} target="_blank" rel="noreferrer">GenRank 원문 ↗</a></div>
 <div className="chips">{Array.from(new Set(data.answers.map(a=>a.model))).map(n=><Channel key={n} name={n}/>)}</div>
 <p>{live?"유효한 답변":"가상 답변"} {data.answers.length}건 · {data.week} 시작 주 · <a href={sourceURL(dept)} target="_blank" rel="noreferrer">출처: GenRank.com ↗</a></p>
 <p className="cacheNote">측정 주 {data.week}(일요일 시작) · 주간 응답 캐시 최대 6시간 · 다음 자동 갱신 {nextWeek} 00:00 KST(새 주차 감지 시 재조회)</p></section></aside></div>

 <Competition data={data} dept={dept}/>
 <footer className="line"><span>{ready&&!warning?"이 브라우저에 자동 저장됩니다.":"진열안은 CSV로 보관할 수 있습니다."} 쇼핑몰 진열은 바뀌지 않습니다.</span><a href={sourceURL(dept)} target="_blank" rel="noreferrer">출처: GenRank.com ↗</a></footer>
 </main>

 <dialog ref={dialog} aria-labelledby="dialogTitle" onCancel={()=>open(null)}>
 <div className="line"><h2 id="dialogTitle">{popup&&titles[popup]}</h2><button aria-label="닫기" onClick={()=>open(null)}><X/></button></div>
 {popup==="upload"&&<><p>{deptName} 전용 · UTF-8 CSV, 최대 1MB, 2~500행입니다. 진열 Y와 대체 후보 N에 각각 재고가 필요합니다. 파일은 이 브라우저에만 저장됩니다.</p>
 <button className="link" onClick={()=>download("샘플.csv",stockCSV(sample))}>샘플 CSV 다운로드</button>
 <input type="file" aria-label="재고 파일" accept=".csv" onChange={e=>{void upload(e.target.files?.[0]);e.target.value=""}}/></>}
 {popup==="help"&&<><p>1. 월, 행사와 상품 분류를 고른 뒤 샘플로 시작하거나 재고 CSV를 올리세요.</p><p>2. 추천 순서대로 배치한 뒤 품절될 상품을 누르세요. 상단 Before → After에 사라지는 질문과 지켜지는 질문이 바로 계산됩니다.</p><p>3. 대체 상품과 예상치를 살펴보고 교체하세요. 되돌리기로 이전 상태를 비교할 수 있습니다.</p><p>4. 임시저장한 안은 같은 브라우저·분류의 저장함에서 열거나 결과 링크로 공유할 수 있습니다.</p></>}
 {popup==="calc"&&<><p>{data.week} 시작 주 · {live?"GenRank API 실측":"체험용 가상 응답"} · {deptName}</p>
 <p>처음 불러온 순서에서 계절 효과를 뺀 가게 점수를 100으로 놓습니다. 각 지수는 해당 점수를 평소 점수로 나눠 100을 곱한 값입니다. 막대 옆은 평소 대비 증감률이고, ‘지금과 비교하면’은 현재 진열 대비 증감률입니다. 비교 기준이 0이면 증감률을 표시하지 않습니다.</p>
 <p>질문과 AI가 같은 답변은 한 번 셉니다. 제품이나 브랜드가 나온 답변마다 1점에 1 ÷ (분류 순위 + 1)을 더합니다. 순위가 없으면 1점입니다.</p>
 <p>이달의 {g.focus}에만 {b.boost}%를 더하고, 앞에 놓인 상품 수 × 0.12에 1을 더한 값으로 나눕니다. 진열 위치와 계절 효과는 시연용 가정입니다.</p>
 <p>한 답변에 여러 상품이 있으면 최고점만 남겨 각 상품 점수 비율대로 나눕니다. 가게 기여도는 전체 점수에서 차지하는 비율입니다. 대체 상품은 해당 자리에서 새로 더할 수 있는 점수가 높은 재고부터 고릅니다.</p>
 <p>품절 직전과 비교하면 품절 시 {delta(loss.total,current.total)}, 교체 시 {delta(after.total,current.total)}입니다. {data.skipped}건은 자료가 불완전해 제외했습니다.</p>
 <p>외부 실측 조건: {discovery.basisLine}. 날씨는 Open-Meteo 서울 7일 예보를 서버에서 30분 캐시로 조회하고, 공휴일은 관공서 공휴일(대체공휴일 포함) 달력으로 다음 공휴일 D-Day를 계산합니다. 조회에 실패하면 날씨 조건은 반영하지 않고 기준 시각만 표시합니다.</p>
 <p>오늘 조건 우선 질문: {cond.summaryLine}. {cond.ruleNote}. 이 규칙은 날씨·공휴일 키워드로 질문군의 순서를 앞으로 당기는 휴리스틱이며, 질문별 실측 응답 수와 품절 시 끊기는 답변 수 자체는 바꾸지 않습니다.</p>
 <p>응답 캐시: GenRank 분류 응답은 측정 주({data.week}) 단위 키로 서버에 저장하고(최대 6시간), 브라우저는 60초 동안 같은 요청을 공유합니다. 새 측정 주(일요일 00:00 KST)가 시작되면 다음 요청에서 다시 읽어 갱신하며, 새 주차가 감지되면 재점검 버튼에 ‘새 주차 갱신됨’으로 표시됩니다.</p>
 <p>외부 실측 출처: Open-Meteo (서울 37.5665°N, 126.978°E) · 대한민국 관공서 공휴일(2026·2027년 월력요항)</p>
 <a href={sourceURL(dept)} target="_blank" rel="noreferrer">출처: GenRank.com ↗</a></>}
 {popup==="save"&&<form onSubmit={e=>{e.preventDefault();if(!name.trim()){warn("이름을 입력하세요.");return}
 if(save([{id:crypto.randomUUID(),title:name.trim(),time:new Date().toLocaleString("ko-KR"),board:b},...drafts])){open(null);tell(name+" 저장 완료")}}}>
 <p>{b.month}월 · {g.occasion} · {deptName}<br/>이 브라우저에 재고와 진열 순서를 저장합니다.</p>
 <label>진열안 이름<input value={name} maxLength={50} onChange={e=>rename(e.target.value)}/></label><button className="btn solid">저장하기</button></form>}
 {popup==="drafts"&&<><p>{deptName} · {drafts.length?drafts.length+"개":"아직 저장한 안이 없습니다."}</p>{drafts.map(d=><div key={d.id} className="line saved">
 <button onClick={()=>{edit(d.board,d.title+" 불러오기 완료");open(null)}}><b>{d.title}</b><small>{d.board.month}월 {d.board.event?seasons[d.board.month-1].event:seasons[d.board.month-1].name} · {d.time}</small></button>
 <button aria-label={d.title+" 삭제"} onClick={()=>asked!==d.id?ask(d.id):save(drafts.filter(item=>item.id!==d.id))}>{asked===d.id?"삭제 확인":<Trash2 size={17}/>}</button></div>)}</>}
 {popup==="reserve"&&b.items.filter(p=>!b.order.includes(p.sku)).map(p=><p key={p.sku}>{nameOf(p)} · {b.out.includes(p.sku)?"가상 품절":p.stock+"개"} · {cash(p.price)} · <a href={genrankLinkForProduct(p,data,dept)} target="_blank" rel="noreferrer">GenRank ↗</a></p>)}
 {popup==="questions"&&<><p>{g.gaps.length?g.gaps.length+"건의 답변이 빠집니다.":"빠지는 답변이 없습니다."}</p>
 {g.gaps.map(i=>{const ans=data.answers[i];return <div className="question" key={i}><Channel name={ans.model}/><p>{ans.slug?<a href={"/question/"+encodeURIComponent(ans.slug)+"?dept="+dept}>{ans.question}</a>:ans.question} · <a target="_blank" rel="noreferrer" href={ans.slug?"https://www.genrank.com/ko-kr/q/"+encodeURIComponent(ans.slug):sourceURL(dept)}>GenRank ↗</a></p><span className={after.answers.has(i)?"tag":"tag amber"}>{after.answers.has(i)?"교체 후 다시 포함":"품절 후 노출 끊김"}</span></div>})}</>}
 {error&&<p role="alert" className="error">{error}</p>}
 </dialog></>
}
