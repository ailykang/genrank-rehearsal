import "server-only";
import { unstable_cache } from "next/cache";
import { catalog, departments } from "./catalog";
import { requestData, dataLoader } from "./genrank";

function currentWeekKST(now=Date.now()){
  const date=new Date(now+9*3600000);
  date.setUTCDate(date.getUTCDate()-date.getUTCDay());
  return date.toISOString().slice(0,10);
}

const fetchCategoryCached=unstable_cache(
  async(key:string,_weekKey:string)=>{
    const token=process.env.GENRANK_API_KEY?.trim();
    if(!token)throw Error("키 없음");
    return requestData(token,fetch,key);
  },
  ["genrank-category-reading-v1"],
  {revalidate:21600,tags:["genrank-weekly"]}
);

const loaders=new Map(departments.map(({key})=>[
  key,
  dataLoader(
    ()=>fetchCategoryCached(key,currentWeekKST()),
    Date.now,
    catalog(key).reading
  )
]));

export function load(key:string){
  const get=loaders.get(key);
  if(!get)throw Error("분류를 찾을 수 없습니다.");
  return get(process.env.GENRANK_API_KEY);
}

const cache=new Map<string,{expires:number;response:Promise<unknown>}>();
let requests:number[]=[];

const fetchDetailCached=unstable_cache(
  async(path:string)=>{
    const token=process.env.GENRANK_API_KEY?.trim();
    if(!token)throw Error("키 없음");
    for(let attempt=0;attempt<2;attempt++){
      const res=await fetch("https://www.genrank.com/api/v2/"+path,{
        headers:{Authorization:"Bearer "+token},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)
      });
      if(res.status===429 && attempt===0){
        await new Promise(r=>setTimeout(r,1500));
        continue;
      }
      if(res.status===429)throw Error("429");if(!res.ok)throw Error("조회 지연");
      return res.json();
    }
    throw Error("조회 지연");
  },
  ["genrank-api-detail-v1"],
  {revalidate:3600,tags:["genrank-detail"]}
);

export async function readAPI<T>(path:string):Promise<T>{
  const now=Date.now(),token=process.env.GENRANK_API_KEY?.trim();
  if(!token)throw Error("키 없음");
  const prior=cache.get(path);
  if(prior && prior.expires>now)return prior.response as Promise<T>;
  requests=requests.filter(t=>now-t<60000);
  if(requests.length>=7)throw Error("429");
  requests.push(now);
  if(cache.size>150)cache.delete(cache.keys().next().value!);
  const response=fetchDetailCached(path) as Promise<T>;
  cache.set(path,{expires:now+3600000,response});
  try{return await response}catch(e){cache.delete(path);throw e}
}
