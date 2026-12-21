export const category = "products-home-vacuums";
export const source = "https://www.genrank.com/ko-kr/c/" + category;
export const kinds = ["로봇", "무선", "물걸레", "침구", "핸디", "공기청정기", "선풍기", "제습기", "가습기", "난방기"] as const;
export type Kind = typeof kinds[number];
export type Product = {
  sku: string; brand: string; model: string; kind: Kind; stock: number; price: number;
  display: boolean; art?: string;
};
export type Answer = { question: string; slug: string; model: string; names: string[] };
export type Leader = {name:string;id:string;slug:string;rank:number;previous_rank:number|null};
export type Reading = {
  leaders?: Leader[];
  mode: "sample" | "live" | "fallback"; week: string; answers: Answer[];
  trends: Record<string, number>; skipped: number;
};
export function normal(s: string) {
  return s.normalize("NFKC").toLowerCase().replace(/[\s\-·_]/gu, "");
}
export const aliases: Record<string, string[]> = {
  "로보락":["Roborock"], "다이슨":["Dyson"], "삼성전자":["삼성","Samsung Electronics","Samsung"],
  "LG전자":["LG","엘지전자","LG Electronics"], "드리미":["Dreame"], "샤오미":["Xiaomi"],
  "에코백스":["Ecovacs"], "레이캅":["Raycop"], "파나소닉":["Panasonic"],
  "일렉트로룩스":["Electrolux"], "테팔":["Tefal"], "비쎌":["Bissell"],
  "위닉스":["Winix"], "코웨이":["Coway"]
};
export function aliasTerms(q: string) {
  const n = normal(q);
  const out = new Set<string>([n]);
  for (const [ko, list] of Object.entries(aliases)) {
    const group = [ko, ...list].map(normal);
    if (group.includes(n)) for (const item of group) out.add(item);
  }
  return out;
}
export function terms(p: Product) {
  const brands = [p.brand,...(Object.hasOwn(aliases,p.brand) ? aliases[p.brand] : [])];
  return [...brands.map(b=>normal(b+p.model)),normal(p.model),...brands.map(normal)];
}
function relevant(question: string, p: Product) {
  const q = normal(question);
  const kind = kinds.find(k=>q.includes(k));
  if (kind && p.kind !== kind) return false;
  const limit = q.match(/(\d+)만원(이하|미만|대)/);
  if (limit) {
    const v = Number(limit[1])*10000;
    if (limit[2]==="대") return p.price>=v && p.price<v+100000;
    return limit[2]==="미만" ? p.price<v : p.price<=v;
  }
  return true;
}
export function coverage(product: Product, reading: Reading) {
  const names = new Set(terms(product));
  return reading.answers.map((cell,i)=>relevant(cell.question, product)
    && cell.names.some(n=>names.has(normal(n))) ? i : -1).filter(i=>i>=0);
}
function movement(p: Product, data: Reading) {
  for (const t of terms(p)) if (Object.hasOwn(data.trends,t)) return data.trends[t];
  return null;
}
export function simulate(inventory: Product[], selected: string[], data: Reading) {
  const out = new Set(selected);
  const displayed = inventory.filter(p=>p.display && p.stock>0);
  const removed = displayed.filter(p=>out.has(p.sku));
  const hits = (p:Product)=>coverage(p,data);
  const before = new Set(displayed.flatMap(hits));
  const left = new Set(displayed.filter(p=>!out.has(p.sku)).flatMap(hits));
  const gaps = [...before].filter(i=>!left.has(i)).sort((a,b)=>a-b);
  const pool = inventory.filter(p=>!p.display && p.stock>0 && !out.has(p.sku)).map(p=>({
    ...p, hits:hits(p), trend:movement(p,data)
  }));
  // 한 진열 자리에 한 상품만 넣고, 이미 회복된 질문과 AI 조합은 다시 세지 않는다.
  const missing = new Set(gaps);
  const used = new Set<string>();
  const swaps = removed.map(old=>{
    const own = hits(old);
    const candidates = pool.filter(p=>!used.has(p.sku) && p.kind===old.kind)
      .map(p=>({...p, restored:p.hits.filter(i=>missing.has(i) && own.includes(i))}))
      .filter(p=>p.restored.length>0)
      .sort((a,b)=> b.restored.length-a.restored.length || (b.trend??0)-(a.trend??0)
        || Math.abs(a.price-old.price)-Math.abs(b.price-old.price) || a.sku.localeCompare(b.sku));
    const pick = candidates[0];
    if(pick) {
      used.add(pick.sku);
      pick.restored.forEach(i=>missing.delete(i));
    }
    return {old, pick:pick ?? null};
  });
  // 다른 품절 상품과 겹치지 않은 질문도 새 진열 상품이 실제로 채우면 반영한다.
  for (const {pick} of swaps) if(pick) for (const i of pick.hits)
    if(missing.delete(i)) pick.restored.push(i);
  return {before:before.size, left:left.size, gaps, missing, swaps, recovered:gaps.length-missing.size};
}
export type Plan = ReturnType<typeof simulate>;

