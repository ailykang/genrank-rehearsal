import Papa from "papaparse";
import { coverage, normal, terms, type Product, type Reading } from "./shop";
import { seasons, catalog, air } from "./catalog";
import { parseStock, stockCSV } from "./csv";

export type Board={items:Product[];month:number;order:string[];out:string[];file:string;boost:number;event?:boolean};
export const nameOf=(p:Product)=>p.brand+" "+p.model;
export function startBoard(key:string, month=3,items=catalog(key).stock,file=""):Board{
  return {items,month,file,event:false,boost:20,order:items.filter(p=>p.display&&p.stock).map(p=>p.sku),out:[]};
}
export function validate(b:Board,key:string){
  if(!b || !Array.isArray(b.items) || b.items.length>500 || !Array.isArray(b.order)||!Array.isArray(b.out) ||
    (b.event!==undefined&&typeof b.event!=="boolean")||typeof b.file!=="string" || !Number.isInteger(b.month)||!seasons[b.month-1] || ![0,10,20,30,50].includes(b.boost))throw Error("저장한 진열안을 읽지 못했습니다.");
  const items=parseStock(stockCSV(b.items));
  if(!correctDept(items,key))throw Error("상품 분류를 확인해 주세요.");
  const ids=new Set(items.filter(p=>p.stock).map(p=>p.sku));
  if(b.order.length!==items.filter(p=>p.display&&p.stock).length || new Set(b.order).size!==b.order.length ||
   [...b.order,...b.out].some(s=>!ids.has(s))) throw Error("저장한 상품 순서를 확인해 주세요.");
  const art=new Map(catalog(key).stock.map(p=>[p.sku,p.art]));
  return {...b,items:items.map(p=>({...p,art:b.file?undefined:art.get(p.sku)}))};
}
export function correctDept(items:Product[],key:string){
  return items.every(p=>(["공기청정기","선풍기","제습기","가습기","난방기"].includes(p.kind))===(key===air));
}
export const percent=(n:number,base:number)=>base>0?Math.round((n/base-1)*1000)/10:null;
export function delta(n:number,base:number){
  const v=percent(n,base);
  return v===null?"비교 기준 없음":(v>0?"+":"")+v+"%";
}
export function guide(board:Board,data:Reading,key:string){
  const {items,order,out,month,boost}=board;
  const season=seasons[month-1],focus=(board.event?season.extra:season.focus)[key===air?air:"products-home-vacuums"];
  const occasion=board.event?season.event:season.name;
  const theme=season.themes[board.event?1:0];
  const ranks=new Map(data.leaders?.map(r=>[normal(r.name),r.rank]));
  const annotated=items.filter(p=>p.stock>0).map(p=>{
    const rank=terms(p).map(n=>ranks.get(n)).find(r=>r!==undefined);
    const hits=coverage(p,data);
    const unit=1+(rank?1/(rank+1):0);
    return {...p,hits,rank,unit,value:unit*(p.kind===focus?1+boost/100:1)};
  });
  type Item=typeof annotated[number];
  const byId=new Map(annotated.map(p=>[p.sku,p]));
  const shelf=order.map(s=>byId.get(s)!);
  const removed=new Set(out);
  const position=(i:number)=>1/(1+0.12*i);
  // 같은 답변이 여러 상품을 언급하면 한 번만 센다. 가장 큰 값에 비례해서 기여분을 나눈다.
  function score(rows:(Item|null)[],plain=false){
    const answers=new Map<number,{max:number;sum:number}>();
    rows.forEach((p,i)=>p?.hits.forEach(id=>{
      const n=(plain?p.unit:p.value)*position(i);
      const cell=answers.get(id)??{max:0,sum:0};
      answers.set(id,{max:Math.max(cell.max,n),sum:cell.sum+n});
    }));
    const parts=rows.map((p,i)=>p?p.hits.reduce((sum,id)=>{
      const cell=answers.get(id)!;
      return sum+cell.max*(plain?p.unit:p.value)*position(i)/cell.sum;
    },0):0);
    return {parts,total:parts.reduce((a,b)=>a+b,0),answers};
  }
  const ordinary=score(annotated.filter(p=>p.display),true).total;
  const current=score(shelf);
  const present=shelf.filter(p=>removed.has(p.sku));
  //  아직 품절을 고르지 않았다면 맨 앞자리로 우선 시연한다.
  const preview=present.length===0;
  const targets=preview?[shelf[0]]:present;
  const blank=new Set(targets.map(p=>p.sku));
  const left=shelf.map(p=>blank.has(p.sku)?null:p);
  const loss=score(left);
  const byOrder=new Set(order);
  const reserves=annotated.filter(p=>!byOrder.has(p.sku)&&!removed.has(p.sku));
  // 동일한 답변을 이미 남은 상품이 차지할 때에는 더 높아지는 부분만 반영한다.
  function best(p:Item,index:number,base:ReturnType<typeof score>,used:Set<string>){
    let winner:Item|null=null, gain=-1;
    for(const q of reserves){
      if(q.kind!==p.kind||!q.hits.length||used.has(q.sku))continue;
      const points=q.value*position(index);
      const extra=q.hits.reduce((v,id)=>v+Math.max(0,points-(base.answers.get(id)?.max??0)),0);
      if(extra>gain || (extra===gain && winner && Math.abs(q.price-p.price)<Math.abs(winner.price-p.price))){
        winner=q;gain=extra;
      }
    }
    return winner;
  }
  const used=new Set<string>();
  const replacements=left.slice();
  for(const [i,p] of shelf.entries()){
    if(!blank.has(p.sku))continue;
    const pick=best(p,i,score(replacements),used);
    if(pick){used.add(pick.sku);replacements[i]=pick}
  }
  const after=score(replacements);
  const gaps=[...current.answers.keys()].filter(i=>!loss.answers.has(i));
  const rows=shelf.map((p,i)=>({
    p,i,share:current.total?100*current.parts[i]/current.total:0,
    pick:blank.has(p.sku)?replacements[i]:best(p,i,score(shelf.map((v,j)=>i===j?null:v)),new Set()),
    active:blank.has(p.sku),priority:current.parts[i]/position(i)
  }));
  const sorted=rows.slice().sort((a,b)=>b.priority-a.priority||a.i-b.i);
  const sortedScore=score(sorted.map(r=>r.p)).total;
  const recommended=sortedScore>=current.total?sorted:rows;
  const newOrder=recommended.map(r=>r.p.sku);
  const available=score(shelf.map(p=>removed.has(p.sku)?null:p));
  const featured=annotated.filter(p=>p.kind===focus && p.hits.length && !removed.has(p.sku))
    .sort((a,b)=>b.hits.length*b.unit-a.hits.length*a.unit);
  return {season,focus,occasion,theme,featured,ordinary,current,loss,after,available,preview,targets,gaps,rows,recommended,newOrder,
    sortedScore:Math.max(current.total,sortedScore),reserves,changed:newOrder.some((v,i)=>v!==order[i])};
}
export type Guide=ReturnType<typeof guide>;
export function swap(board:Board,row:Guide["rows"][number]):Board{
  if(!row.pick)return board;
  return {...board,order:board.order.map(s=>s===row.p.sku?row.pick!.sku:s),out:[...new Set([...board.out,row.p.sku])]};
}
export function encodeShareQuery(board:Board):string{
  const p=new URLSearchParams();
  p.set("month",String(board.month));
  if(board.event)p.set("event","1");
  if(board.boost!==20)p.set("boost",String(board.boost));
  if(!board.file){
    if(board.order.length)p.set("order",board.order.join(","));
    if(board.out.length)p.set("out",board.out.join(","));
  }
  return "?"+p.toString();
}
export function applyShareQuery(base:Board,search:string,key:string):{board:Board;shared:boolean}{
  const p=new URLSearchParams(search);
  const month=Number(p.get("month"));
  const hasAny=p.has("month")||p.has("event")||p.has("boost")||p.has("order")||p.has("out");
  if(!hasAny)return {board:base,shared:false};
  const next:Board={...base};
  if(Number.isInteger(month)&&seasons[month-1])next.month=month;
  if(p.has("event"))next.event=p.get("event")==="1";
  const boost=Number(p.get("boost"));
  if([0,10,20,30,50].includes(boost))next.boost=boost;
  const stockIds=new Set(next.items.filter(i=>i.stock>0).map(i=>i.sku));
  const rawOrder=p.get("order")?.split(",").map(s=>s.trim()).filter(Boolean);
  if(rawOrder&&rawOrder.length===next.order.length&&new Set(rawOrder).size===rawOrder.length&&rawOrder.every(s=>stockIds.has(s))){
    next.order=rawOrder;
  }
  const rawOut=p.get("out")?.split(",").map(s=>s.trim()).filter(Boolean);
  if(rawOut&&rawOut.every(s=>stockIds.has(s))){
    next.out=[...new Set(rawOut)];
  }
  try{return {board:validate(next,key),shared:true}}catch{return {board:base,shared:false}}
}
export function exportGuide(b:Board,g:Guide,d:Reading) {
  return "\uFEFF"+Papa.unparse([
    ["시즌","이달 품목","권장 순서","현재 순서","SKU","상품명","남은 재고","가상 품절","가게 기여도(%)","대체 SKU","품절 시 다음 상품","대체 재고","평소 대비 현재","품절 가정","교체 가정","현재 대비 품절","현재 대비 교체","시즌 가정(%)","재고 기준","응답 기준","측정 주","출처"],
    ...g.rows.map(({p,i,pick,share})=>[
      "2027년 "+b.month+"월 "+g.occasion,g.focus,g.newOrder.indexOf(p.sku)+1,i+1,p.sku,nameOf(p),p.stock,b.out.includes(p.sku)?"Y":"N",share.toFixed(1),
      pick?.sku??"",pick?nameOf(pick):"빈자리 남음",pick?.stock??"",delta(g.current.total,g.ordinary),delta(g.loss.total,g.ordinary),delta(g.after.total,g.ordinary),
      delta(g.loss.total,g.current.total),delta(g.after.total,g.current.total),b.boost,b.file?"매장 CSV":"기본 진열 구성",d.mode==="live"?"실측 기반 예상":"가상 응답",d.week,"GenRank.com"])
  ],{escapeFormulae:true,newline:"\r\n"});
}
