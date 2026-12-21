import Papa from "papaparse";
import {kinds,type Product,type Kind,type Reading,type Plan} from "./shop";
const header=["SKU","브랜드","상품명","유형","가격","재고","진열"];
export const maxBytes=1024*1024;
export function parseStock(text:string):Product[] {
  if(!text.trim() || text.includes("\uFFFD") || text.includes("\0"))
    throw Error("내용과 인코딩을 확인하세요. UTF-8 CSV 파일만 읽을 수 있습니다.");
  const parsed=Papa.parse<string[]>(text.replace(/^\uFEFF/,""),{delimiter:",",skipEmptyLines:"greedy",preview:502});
  if(parsed.errors.length) throw Error("쉼표와 따옴표를 확인해 주세요. CSV 형식을 읽을 수 없습니다.");
  const [cols,...rows]=parsed.data;
  const fields=cols?.map(s=>s.trim().toUpperCase())??[];
  if(fields.length!==header.length || !header.every(h=>fields.includes(h))) throw Error("양식의 일곱 열이 필요합니다. 샘플 CSV를 내려받아 확인하세요.");
  if(rows.length<2 || rows.length>500) throw Error("상품을 2개 이상 500개 이하로 등록해 주세요.");
  const seen=new Set<string>();
  const items=rows.map((row,i)=>{
    const [sku,brand,model,kind,price,stock,display]=header.map(h=>row[fields.indexOf(h)]?.trim()??"");
    const error=(msg:string)=>Error((i+2)+"행을 확인하세요. "+msg);
    if(row.length!==header.length || [sku,brand,model].some(s=>!s || s.length>80 || /^[=+@-]/.test(s) || /[\x00-\x1f]/.test(s)))
      throw error("SKU, 브랜드, 상품명을 80자 이내의 일반 텍스트로 채우세요.");
    if(seen.has(sku)) throw error("중복된 SKU입니다.");
    seen.add(sku);
    if(!kinds.includes(kind as Kind)) throw error("유형은 "+kinds.join(" · ")+" 중 하나를 쓰세요.");
    if(!/^\d{1,10}$/.test(price) || !/^\d{1,7}$/.test(stock) || !["Y","N"].includes(display))
      throw error("가격과 재고는 0 이상의 정수, 진열은 Y 또는 N으로 입력하세요.");
    return {sku,brand,model,kind:kind as Kind,stock:Number(stock),price:Number(price),display:display==="Y"};
  });
  if(!items.some(p=>p.display && p.stock>0)) throw Error("재고가 남아 있는 진열 상품(Y)이 필요합니다.");
  if(!items.some(p=>!p.display && p.stock>0)) throw Error("재고가 남아 있는 대체 후보(N)가 필요합니다.");
  return items;
}
function csv(rows:(string|number)[][]) {
  return "\uFEFF"+Papa.unparse(rows,{escapeFormulae:true,newline:"\r\n"});
}
export function stockCSV(items:Product[]) {
  return csv([header,...items.map(p=>[p.sku,p.brand,p.model,p.kind,p.price,p.stock,p.display?"Y":"N"])]);
}
export function planCSV(plan:Plan,reading:Reading,stockMode:string) {
  return csv([["기존 SKU","품절 상품","교체 SKU","대체 상품","대체가","재고","대체 가능한 답변 수","교체 후 포함되는 질문","AI 데이터","재고 기준","참조 주차","출처"],
    ...plan.swaps.map(({old,pick})=>[old.sku,old.brand+" "+old.model,pick?.sku??"",pick? pick.brand+" "+pick.model:"대체 후보 없음",
    pick?.price??"",pick?.stock??"",pick?.restored.length??0,
    [...new Set(pick?.restored.map(i=>reading.answers[i].question))].join(" / "),
    reading.mode==="live"?"GenRank 실측":"가상 응답 예시",stockMode,reading.week,"GenRank.com"])]);
}
export function download(filename:string,content:string) {
  const url=URL.createObjectURL(new Blob([content],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a"); a.href=url; a.download=filename; document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
