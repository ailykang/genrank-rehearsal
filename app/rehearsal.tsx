"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {ArrowRight, BellRing, CalendarDays, Check, ChevronDown, CircleHelp, Download, ExternalLink, FolderOpen, Info, Link2, RefreshCw, Save, Trash2, Undo2, Upload, X} from "lucide-react";
import {aliasTerms,normal,type Product,type Reading} from "../lib/shop";
import {brandSlugs,brandURL,catalog,departments,seasons,sourceURL} from "../lib/catalog";
import {download,maxBytes,parseStock,stockCSV} from "../lib/csv";
import {analyzeOutageQuestions} from "../lib/insights";
import {applyShareQuery,correctDept,delta,encodeShareQuery,exportGuide,guide,nameOf,startBoard,swap,validate,type Board,type Guide} from "../lib/planner";
import {Art,Channel,Logo} from "./visuals";
import "./studio.css";
import "./shop-report.css";
import ShopReport from "./shop-report";
import {Competition} from "./competition";

type Draft={id:string;title:string;time:string;board:Board};
type RecheckNote={savedAt:string;week:string;nextDate:string;month:number;scoreLabel:string};
const titles={upload:"내 매장 CSV 불러오기",save:"진열안 임시저장",drafts:"저장한 진열안",help:"사용 가이드",calc:"예상치는 어떻게 계산하나요?",reserve:"대체 재고",questions:"품절되면 빠지는 손님 질문"};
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

export default function Rehearsal({dept,data}:{dept:string;data:Reading}){
 const [b,setBoard]=useState(()=>startBoard(dept));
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
 const defaultStock=catalog(dept).stock;
 const [expanded,setExpanded]=useState(false);
 const [questionsOpen,setQuestionsOpen]=useState(false);

 const foldedCount=g.rows.slice(3).filter(r=>!b.out.includes(r.p.sku)).length;
 const max=Math.max(current.total,loss.total,after.total,ordinary,1);
 useEffect(()=>{
  try{
   const auto=localStorage.getItem(storage);
   const initial=auto?validate(JSON.parse(auto),dept):startBoard(dept);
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
 },[dept,storage,recheckKey]);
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
    if(!navigator.clipboard?.writeText)throw Error();
    await navigator.clipboard.writeText(url);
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
 <header className="shopHeader">
  <div className="wrap masthead">
   <Logo/>
   <nav aria-label="진열 도구"><a href="#board" aria-current="page">진열판</a><a href="#guide">진열 가이드</a><a href="#competitors">경쟁 브랜드</a></nav>
   <div className="headTools">
    <button aria-label="사용 가이드" onClick={()=>show("help")}><CircleHelp size={19}/></button>
    <button onClick={()=>show("drafts")}><FolderOpen size={17}/>저장함 {drafts.length}</button>
    <button className="savePlan" onClick={()=>show("save")}><Save size={16}/>임시저장</button>
   </div>
  </div>
 </header>
 <main className="wrap studio">
  <section className="controlLine" aria-label="2027년 행사와 상품 분류">
   <div className="filters">
    <label><CalendarDays size={17}/><span><span className="year">2027년 </span>{b.month}월</span><ChevronDown size={15}/>
     <select aria-label="행사 월" value={b.month} onChange={e=>edit({...b,month:Number(e.target.value),event:false})}>
      {seasons.map(s=><option key={s.month} value={s.month}>2027년 {s.month}월</option>)}
     </select>
    </label>
    <label><span>{g.occasion}</span><ChevronDown size={15}/>
     <select aria-label="행사" value={Number(!!b.event)} onChange={e=>edit({...b,event:e.target.value==="1"})}>
      {[season.name,season.event].map((title,i)=><option key={title} value={i}>{title}</option>)}
     </select>
    </label>
    <label><span className="fullDept">{deptName}</span><span className="shortDept">{dept===departments[0].key?"청소기":"공기 가전"}</span><ChevronDown size={15}/>
     <select aria-label="상품 분류" value={dept} onChange={e=>location.assign("/category/"+e.target.value+"?month="+b.month+"&event="+Number(!!b.event))}>
      {departments.map(d=><option key={d.key} value={d.key}>{d.title}</option>)}
     </select>
    </label>
   </div>
   <ShopReport dept={dept} data={data} product={outage.targetLabel}/>
   <div className="csvTools">
    <button onClick={()=>show("upload")} aria-label="내 매장 CSV 불러오기" title="내 매장 CSV 불러오기"><Upload size={16}/><span>내 매장 CSV 불러오기</span></button>
    <button onClick={downloadPlan} aria-label="진열안 CSV" title="진열안 CSV 다운로드"><Download size={16}/><span>진열안 CSV</span></button>
   </div>
  </section>
   {/* 안정성 상태 UI: 느린 응답 / 429·네트워크 오류 / 빈 응답 */}
 {reloading&&(
  <div role="status" aria-live="polite" className="loadingBar paper">
   <span className="skeletonBar"/>
   <span>GenRank 최신 실측 데이터를 불러오는 중입니다. 응답이 지연되고 있습니다…</span>
  </div>
 )}
 {data.mode==="fallback"&&(
  <div role="alert" className="error retryBar">
   <span>GenRank API 요청이 지연(429 한도 초과 또는 네트워크 오류)되어 가상 데이터로 전환했습니다. 잠시 뒤 다시 시도해 주세요.</span>
   <button className="btn miniBtn" onClick={retryLive}><RefreshCw size={14}/>다시 시도</button>
  </div>
 )}
 {data.answers.length===0&&(
  <div role="status" className="error retryBar">
   <span>이번 주 유효한 AI 질문 응답이 비어 있습니다(0건). 분류를 바꾸거나 잠시 뒤 다시 확인해 주세요.</span>
   <button className="btn miniBtn" onClick={retryLive}><RefreshCw size={14}/>다시 시도</button>
  </div>
 )}
 {warning&&<p className="error" role="alert">{warning}</p>}


  {msg&&<div className="boardMessage" role="status">{msg}<button aria-label="알림 닫기" onClick={()=>tell("")}><X size={16}/></button></div>}
  <div id="board" className="workbench">
   <section className="inventory" aria-labelledby="shelfTitle">
    <div className="boardTitle">
     <h1 id="shelfTitle">우리 가게 진열판</h1>
     <div className="historyTools">
      <button disabled={!history.length} onClick={undo}><Undo2 size={15}/>되돌리기</button>
      <button onClick={()=>edit({...startBoard(dept,b.month),event:b.event},"기본 진열 구성으로 돌아왔습니다.")}>초기화</button>
     </div>
    </div>
    <p className="boardHint">상품을 눌러 품절 전후의 AI 추천 질문을 비교하세요.</p>
    <div className="stockLabels" aria-hidden="true"><span>순서</span><span>진열 상품</span><span>가게 기여도</span><span>품절 설정</span><span>출처</span></div>
    <ol id="stockList" className={"stockList"+(expanded?" showAll":"")}>
     {g.rows.map(({p,i,share})=>{
      const chosen=b.out.includes(p.sku);
      return <li key={p.sku} className={chosen?"stockRow isOut":"stockRow"}>
       <button className="stockSwitch" aria-pressed={chosen} onClick={()=>toggle(p.sku)} aria-label={nameOf(p)+" 품절"} aria-describedby={"stock-details-"+i}>
        <span className="stockNo">{String(i+1).padStart(2,"0")}</span>
        <span className="stockArt"><Art item={p}/></span>
        <span className="stockInfo"><span className="stockName"><span>{p.brand}</span> <strong>{p.model}</strong></span>
         <small id={"stock-details-"+i}>{cash(p.price)}<span>재고 {p.stock}개</span><span className="sr-only">가게 기여도 {share.toFixed(1)}%</span></small>
        </span>
        <span className="shareValue">{share.toFixed(1)}<small>%</small></span>
        <span className="switchTrack" aria-hidden="true"><span/></span>
       </button>
       <a className="rowSource" href={genrankLinkForProduct(p,data,dept)} target="_blank" rel="noreferrer" aria-label={p.brand+" GenRank 원문"} title={p.brand+" · "+data.week+" 시작 주 · GenRank.com 원문"}><ExternalLink size={15}/></a>
      </li>
     })}
    </ol>
    {(expanded||foldedCount>0)&&<button className="moreRows" aria-expanded={expanded} aria-controls="stockList" onClick={()=>setExpanded(!expanded)}>{expanded?"목록 접기":"나머지 "+foldedCount+"개 보기"}<ChevronDown size={15}/></button>}
    <div className="stockFoot">
     <span>{b.file||"기본 진열 구성"} · {b.order.length}개</span>
     <button onClick={()=>show("reserve")}>대체 재고 {g.reserves.length}개 <ArrowRight size={14}/></button>
    </div>
   </section>

   <section className="questionSheet" id="outcome" aria-labelledby="questionTitle">
    <div className="sheetHead"><h2 id="questionTitle">AI 추천 질문 변화</h2><a className="sheetSource" href={sourceURL(dept)} target="_blank" rel="noreferrer">{live?"API 실측":"가상 데이터"}<ExternalLink size={13}/></a></div>
    <div aria-live="polite" aria-atomic="true">
     <p className="scenario">{g.preview?"1번 품절 미리보기":picked.length===1?(picked[0].i+1)+"번 품절":picked.length+"개 품절"} · {outage.targetLabel}</p>
     <div className="questionNumbers">
      <div><span>추천이 줄어드는 질문</span><b>{outage.brokenQuestionCount}<small>개</small></b><span>답변 {outage.lostAnswerCount}건 감소</span></div>
      <ArrowRight aria-hidden="true" size={28} strokeWidth={1.5}/>
      <div><span>교체로 지키는 질문</span><b>{outage.savedQuestionCount}<small>개</small></b><span>그중 {outage.savedAnswerCount}건 유지</span></div>
     </div>
    </div>
    <div className="replacementList">{picked.map(r=>
     <div className="replacement" key={r.p.sku}>
      <div className="replacementTitle"><span>{r.i+1}번 자리에 {r.pick?"추천하는 상품":"넣을 상품이 없어요"}</span>
       {r.pick&&<a href={genrankLinkForProduct(r.pick,data,dept)} target="_blank" rel="noreferrer">{data.week} 시작 주 · GenRank.com <ExternalLink size={12}/></a>}
      </div>
      {r.pick?<><div className="swapItem"><span className="stockArt"><Art item={r.pick}/></span>
       <div><b>{nameOf(r.pick)}</b><p>{cash(r.pick.price)} · 재고 {r.pick.stock}개</p>
        <small>{r.pick.rank?"분류 "+r.pick.rank+"위 · ":""}관련 답변 {r.pick.hits.length}건</small>
       </div></div>
       <button className="doSwap" onClick={()=>replace(r)}>이 상품으로 바로 교체<ArrowRight size={18}/></button>
      </>:<p>같은 종류의 대체 재고 중 AI가 추천한 상품이 없습니다.</p>}
     </div>)}
    </div>
    {outage.items.length>0&&<div className="questionLinks">
     <div className="questionLabel"><b>{outage.brokenQuestionCount?"어떤 질문이 바뀌나요?":"이번 주 질문"}</b>
      <button onClick={()=>show("questions")}>빠지는 답변 {outage.lostAnswerCount}건 <ArrowRight size={14}/></button>
     </div>
     {!outage.brokenQuestionCount&&<p>현재 진열에서 빠지는 추천 답변이 없어요.</p>}
     <ul>{outage.items.slice(0,questionsOpen?outage.items.length:2).map(item=>
      <li key={item.slug||item.question}>
       {item.slug?<a className="query" href={"/question/"+encodeURIComponent(item.slug)+"?dept="+dept}>{item.question}</a>:<span>{item.question}</span>}
       <span className={item.saved?"retained":"lost"}>{!item.lostAnswers?item.savedAnswers+"건":item.saved?"교체 후 "+item.savedAnswers+"/"+item.lostAnswers+"건":"빈자리 남음"}</span>
       <a className="querySource" title={data.week+" 시작 주 · GenRank.com 질문 원문"} aria-label={item.question+" GenRank 원문"} href={item.genrankSlug?"https://www.genrank.com/ko-kr/q/"+encodeURIComponent(item.genrankSlug):sourceURL(dept)} target="_blank" rel="noreferrer"><ExternalLink size={14}/></a>
      </li>)}</ul>
     {outage.items.length>2&&<button className="moreQueries" aria-expanded={questionsOpen} onClick={()=>setQuestionsOpen(!questionsOpen)}>{questionsOpen?"접기":"질문 "+outage.items.length+"개 모두 보기"}<ChevronDown size={14}/></button>}
    </div>}
    <div className="methodLine"><span>{data.week} 시작 주 · 질문 {outage.totalQuestions}개 · 답변 {outage.totalAnswers}건</span>
     <a href={sourceURL(dept)} target="_blank" rel="noreferrer">출처: GenRank.com <ExternalLink size={12}/></a>
    </div>
   </section>
  </div>
  <div className="planActions">
   <button onClick={toggleRecheck} aria-pressed={!!recheck}><BellRing size={16}/>{recheck?recheck.week!==data.week?"새 주차("+data.week+") 갱신됨":recheck.nextDate+" 재점검 예약됨":"다음 달 1일 재점검"} </button>
   <button onClick={()=>void copyShareLink()}><Link2 size={16}/>{copied?"링크 복사됨":"결과 링크 공유"}</button>
  </div>
  <section id="guide" className="guideGrid" aria-label="이번 달 진열 순서 기획 가이드">
   <div className="merchPlan">
    <h2>이번 달 진열 순서 기획 가이드</h2>
    <div className="seasonNote">
     <h3>{b.month}월 {g.occasion} · {g.focus} 재고</h3>
     <p>{season.keywords}</p>
     <div>{g.featured.length?"먼저 살펴볼 브랜드 · "+[...new Set(g.featured.map(p=>p.brand))].slice(0,3).join(" · "):"AI 답변에 나온 재고가 없어요."}</div>
     <a href={"/category/"+g.theme.key}>{g.theme.title} 보기 <ArrowRight size={14}/></a>
     <a href={sourceURL(g.theme.key)} target="_blank" rel="noreferrer">GenRank 시즌 원문 <ExternalLink size={13}/></a>
    </div>
    <div className="arrange">
     <div><b>{g.recommended[0].priority?nameOf(g.recommended[0].p)+"부터 진열하세요":"추천할 자료가 부족해요"}</b>
      <p>{g.changed?"배치 시 평소 대비 "+delta(g.sortedScore,ordinary)+" 예상":"현재 순서를 유지하세요"} · {g.focus} 수요 +{b.boost}% 가정</p>
     </div>
     <button className="btn solid" disabled={!g.changed} onClick={()=>edit({...b,order:g.newOrder},"추천 순서대로 배치했습니다.")}>{g.changed?"이 순서대로 바로 배치":"추천 순서 적용 중"}<Check size={15}/></button>
    </div>
    <details className="order"><summary>추천 순서와 품절 시 다음 상품</summary>
     {g.recommended.map(({p,pick,i},index)=><p key={p.sku}>{i+1}번 → {index+1}번 · <a href={genrankLinkForProduct(p,data,dept)} target="_blank" rel="noreferrer">{nameOf(p)}</a> 품절 시 {pick?<a href={genrankLinkForProduct(pick,data,dept)} target="_blank" rel="noreferrer">{nameOf(pick)}</a>:"빈자리 남음"}</p>)}
    </details>
    <div className="evidenceBlock"><div className="line"><h3>살펴본 AI 답변</h3><a className="cardSource" href={sourceURL(dept)} target="_blank" rel="noreferrer">GenRank 원문 <ExternalLink size={13}/></a></div>
     <div className="chips">{Array.from(new Set(data.answers.map(a=>a.model))).map(n=><Channel key={n} name={n}/>)}</div>
     <p>{live?"유효한 답변":"가상 답변"} {data.answers.length}건 · {data.week} 시작 주</p>
    </div>
   </div>
   <section className="impact" id="impact">
 <div className="line"><div className="impactTitleWrap"><span className="simBadge">품절 시뮬레이션 · 가정 수치</span><h2>예상 AI 추천 유입 지수</h2></div><button aria-label="계산 방법" onClick={()=>show("calc")}><Info size={19}/></button></div>
 <p>{g.preview?"첫 상품이 품절된다면":picked.length+"개 품절을 가정하면"} · 평소 진열을 100으로 계산</p>
 <div className="chart" aria-live="polite">{kpis.map(([label,n])=><div className="meter" key={label}><div className="line"><span>{label} <small className="indexValue">{ordinary>0?(n/ordinary*100).toFixed(1):"—"}</small></span><b>{delta(n,ordinary)}</b></div><div className="track"><i style={{width:n/max*100+"%"}}/></div></div>)}</div>
 <div className="vsNow">지금과 비교하면 <strong>품절 {delta(loss.total,current.total)} · 교체 {delta(after.total,current.total)}</strong></div>
 <div className="footnote">{live?"GenRank 실측 답변과 순위":"가상 AI 답변과 순위"}에 진열 순서와 계절 수요를 적용한 예상치입니다. 실제 방문자 수나 가게 언급 횟수는 집계하지 않아요. <a className="sourceLight" href={sourceURL(dept)} target="_blank" rel="noreferrer">출처: GenRank.com ({data.week} 시작 주) ↗</a></div>
 <label className="factor">{g.focus} 수요가 평소보다<select value={b.boost} onChange={e=>edit({...b,boost:Number(e.target.value)})}>{[0,10,20,30,50].map(n=><option key={n} value={n}>{n===0?"같다면":n+"% 늘면"}</option>)}</select></label>
 </section>


  </section>
  <Competition data={data} dept={dept}/>
 <footer className="line"><span>{ready&&!warning?"이 브라우저에 자동 저장됩니다.":"진열안은 CSV로 보관할 수 있습니다."} 쇼핑몰 진열은 바뀌지 않습니다.</span><a href={sourceURL(dept)} target="_blank" rel="noreferrer">출처: GenRank.com ↗</a></footer>
 </main>

 <dialog ref={dialog} aria-labelledby="dialogTitle" onCancel={()=>open(null)}>
 <div className="line"><h2 id="dialogTitle">{popup&&titles[popup]}</h2><button aria-label="닫기" onClick={()=>open(null)}><X/></button></div>
 {popup==="upload"&&<><p>{deptName} 전용 · UTF-8 CSV, 최대 1MB, 2~500행입니다. 진열 Y와 대체 후보 N에 각각 재고가 필요합니다. 파일은 이 브라우저에만 저장됩니다.</p>
 <button className="link" onClick={()=>download("매장-재고-양식.csv",stockCSV(defaultStock))}>재고 CSV 양식 다운로드</button>
 <input type="file" aria-label="재고 파일" accept=".csv" onChange={e=>{void upload(e.target.files?.[0]);e.target.value=""}}/></>}
 {popup==="help"&&<><p>1. 월, 행사와 상품 분류를 고른 뒤 기본 진열 구성으로 시작하거나 재고 CSV를 올리세요.</p><p>2. 추천 순서대로 배치한 뒤 품절될 상품을 누르세요. 추천이 줄어드는 질문과 교체 후 지킬 수 있는 질문을 확인하세요.</p><p>3. 대체 상품과 예상치를 살펴보고 교체하세요. 되돌리기로 이전 상태를 비교할 수 있습니다.</p><p>4. 임시저장한 안은 같은 브라우저·분류의 저장함에서 열거나 결과 링크로 공유할 수 있습니다.</p></>}
 {popup==="calc"&&<><p>{data.week} 시작 주 · {live?"GenRank API 실측":"가상 응답"} · {deptName}</p>
 <p>처음 불러온 순서에서 계절 효과를 뺀 가게 점수를 100으로 놓습니다. 각 지수는 해당 점수를 평소 점수로 나눠 100을 곱한 값입니다. 막대 옆은 평소 대비 증감률이고, ‘지금과 비교하면’은 현재 진열 대비 증감률입니다. 비교 기준이 0이면 증감률을 표시하지 않습니다.</p>
 <p>질문과 AI가 같은 답변은 한 번 셉니다. 제품이나 브랜드가 나온 답변마다 1점에 1 ÷ (분류 순위 + 1)을 더합니다. 순위가 없으면 1점입니다.</p>
 <p>이달의 {g.focus}에만 {b.boost}%를 더하고, 앞에 놓인 상품 수 × 0.12에 1을 더한 값으로 나눕니다. 진열 위치와 계절 효과는 비교를 위한 가정입니다.</p>
 <p>한 답변에 여러 상품이 있으면 최고점만 남겨 각 상품 점수 비율대로 나눕니다. 가게 기여도는 전체 점수에서 차지하는 비율입니다. 대체 상품은 해당 자리에서 새로 더할 수 있는 점수가 높은 재고부터 고릅니다.</p>
 <p>품절 직전과 비교하면 품절 시 {delta(loss.total,current.total)}, 교체 시 {delta(after.total,current.total)}입니다. {data.skipped}건은 자료가 불완전해 제외했습니다.</p>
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
 {g.gaps.map(i=>{const ans=data.answers[i];return <div className="question" key={i}><Channel name={ans.model}/><p>{ans.slug?<a href={"/question/"+encodeURIComponent(ans.slug)+"?dept="+dept}>{ans.question}</a>:ans.question} · <a target="_blank" rel="noreferrer" href={ans.slug?"https://www.genrank.com/ko-kr/q/"+encodeURIComponent(ans.slug):sourceURL(dept)}>GenRank ↗</a></p><span className={after.answers.has(i)?"tag":"tag amber"}>{after.answers.has(i)?"교체 후 다시 포함":"빈자리 남음"}</span></div>})}</>}
 {error&&<p role="alert" className="error">{error}</p>}
 </dialog></>
}
