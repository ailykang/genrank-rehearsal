import {storeReport,isLimited} from "../../../lib/store-report";
import {departments} from "../../../lib/catalog";
import {lookup,matchLeader} from "../../../lib/brands";
import {load,readAPI} from "../../../lib/server";

const MAX_BODY_BYTES=2048;

function allowedOrigins(req:Request){
  const origins=new Set<string>();
  try{origins.add(new URL(req.url).origin)}catch{}
  if(process.env.SITE_URL){
    try{origins.add(new URL(process.env.SITE_URL).origin)}catch{}
  }
  const host=(req.headers.get("x-forwarded-host")||req.headers.get("host")||"").split(",")[0].trim();
  if(host && /^[a-z0-9.-]+(?::\d+)?$/i.test(host)){
    const proto=(req.headers.get("x-forwarded-proto")||"").split(",")[0].trim().toLowerCase();
    if(proto==="http"||proto==="https") origins.add(proto+"://"+host);
    else {origins.add("https://"+host);origins.add("http://"+host);}
  }
  return origins;
}

export async function POST(req:Request){
  const same=req.headers.get("origin");
  const ct=(req.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
  if(!same || !allowedOrigins(req).has(same) || ct!=="application/json")
    return new Response(null,{status:403});
  if(!process.env.GENRANK_API_KEY?.trim())return new Response(null,{status:503});
  const cl=req.headers.get("content-length");
  if(cl!==null && (!/^\d+$/.test(cl.trim()) || Number(cl)>MAX_BODY_BYTES))
    return new Response(null,{status:413});
  const raw=await req.text().catch(()=>null);
  if(raw===null)return new Response(null,{status:400});
  if(Buffer.byteLength(raw,"utf8")>MAX_BODY_BYTES)return new Response(null,{status:413});
  let body:Record<string,unknown>|null=null;
  try{body=JSON.parse(raw)}catch{body=null}
  if(!body || !departments.some(d=>d.key===body.key) || typeof body.name!=="string"||
    !/^[\p{L}\p{N} .&'()_+-]{1,80}$/u.test(body.name))return new Response(null,{status:400});
  try{
    const deptKey=String(body.key);
    const name=body.name.trim();if(!name)return new Response(null,{status:400});
    const data=await load(deptKey);
    if(data.mode!=="live")return new Response(null,{status:503});
    if(body.report===true){
      const result=await storeReport(name,deptKey,data,readAPI);
      return Response.json({result},{headers:{"Cache-Control":"no-store"}});
    }
    const leader=body.auto
      ? data.leaders?.slice(0,5).find(e=>e.name===name)
      : matchLeader(name,data.leaders);
    if(body.auto&&!leader)return new Response(null,{status:400});
    const result=await lookup(name,deptKey,readAPI,leader);
    return Response.json({result},{headers:{"Cache-Control":"no-store"}});
  }catch(e){return new Response(null,{status:isLimited(e)?429:502})}
}
