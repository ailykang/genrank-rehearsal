import {chromium} from "playwright";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdir} from "node:fs/promises";
const base=process.env.QA_URL??"http://127.0.0.1:3233";
const out=".artifacts/"+(base.startsWith("https:")?"prod-report":"check-report");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:"chrome"});
const require=createRequire(import.meta.url);
const issues=[];
try{
 for (const width of [1440,390]){
 const p=await browser.newPage({viewport:{width,height:width===390?844:1000},locale:"ko-KR"});
 p.setDefaultTimeout(45000);
 p.on("pageerror",e=>issues.push(e.message));
 const status=await p.goto(base+"/",{waitUntil:"networkidle",timeout:65000});
 assert.equal(status.status(),200);
 const live=(await p.locator(".sheetSource").innerText()).includes("실측");
 const input=p.getByLabel("내 샵 또는 브랜드명");
 if(live&&width===1440){
  await p.route("**/api/compare",async route=>{
    await new Promise(resolve=>setTimeout(resolve,2850));
    await route.fulfill({status:429,body:""});
  },{times:1});
  await input.fill("다이슨");await input.press("Enter");
  await p.locator(".shopReport").getByText(/응답이 지연/).waitFor({timeout:4000});
  await p.locator(".shopReport").getByText(/429/).waitFor();
  await p.locator(".shopReport").getByRole("button",{name:"다시 시도"}).click();
 }else{await input.fill("다이슨");await input.press("Enter")}
 await p.locator(".shopReport .reportContent,.shopReport [role=alert]").first().waitFor();
 console.log(width,live,(await p.locator(".shopReport").innerText()).slice(0,320));
 await p.screenshot({path:out+"/shop-"+width+".png"});
 assert.equal(await p.locator(".direct").count(),1);
 assert.equal(await p.locator(".concentration strong").count(),1);
 await p.locator(".shopReport summary").click();
 await p.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
 const violations=await p.evaluate(async()=> (await window.axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}})).violations.map(x=>[x.id,x.nodes.slice(0,2).map(n=>n.target)]));
 console.log("접근성",width,JSON.stringify(violations));
 if(violations.length)issues.push(violations);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
 await p.getByRole("button",{name:"분석 닫기"}).click();
 if(width===1440){
  const path=await p.locator("a.query").first().getAttribute("href");
  const all=["/","/category/products-home-vacuums","/brand/dyson-2",path];
  const titles=new Set(),canonicals=new Set();
  for(const route of all){
   const r=await p.request.get(base+route,{headers:{"user-agent":"Googlebot"},timeout:65000});
   const html=await r.text();
   const meta=await p.evaluate(s=>{
    const d=new DOMParser().parseFromString(s,"text/html");
    return [d.title,d.querySelector("link[rel=canonical]")?.href,d.querySelector('meta[name=description]')?.content,d.querySelector('meta[property="og:image"]')?.content]
   },html);
   console.log(route,r.status(),meta[0],meta[1],meta.slice(2).every(Boolean));
   if(r.status()!==200||!meta.every(Boolean))issues.push(route);
   titles.add(meta[0]);canonicals.add(meta[1]);
  }
  assert.equal(titles.size,4);assert.equal(canonicals.size,4);
 }
 await p.close();
 }
 assert.deepEqual(issues,[]);
}finally{await browser.close()}
