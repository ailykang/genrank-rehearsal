import {chromium} from "playwright";
import {mkdir, readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require=createRequire(import.meta.url);
const out=".artifacts/v2"; const base=process.env.QA_URL||"http://127.0.0.1:3217";
await mkdir(out,{recursive:true});
const browser=await chromium.launch(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{channel:"chrome"});
try {
  const errors=[];
  for(const w of [1440,768,375]){
    const p=await browser.newPage({viewport:{width:w,height:w===1440?960:840},locale:"ko-KR"});
    p.on("pageerror",e=>errors.push(e.message));
    p.on("console",msg=>{if(msg.type()==="error") errors.push(msg.text().slice(0,150));});
    p.on("response",r=>{if(r.status()>=400)errors.push(r.url()+" "+r.status());});
    const resp=await p.goto(base+"/",{waitUntil:"networkidle"});
    assert.equal(resp.status(),200);

    const capture=async(label)=>{
      await p.evaluate(async()=>{await document.fonts.ready; await Promise.allSettled(document.getAnimations().map(a=>a.finished));});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await p.screenshot({path:out+"/"+label+"-"+w+".png",fullPage:true});
      await p.addScriptTag({path:require.resolve("axe-core/axe.min.js")});const violations=await p.evaluate(async()=> (await window.axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21aa","wcag22aa"]}})).violations.map(v=>[v.id,v.nodes.slice(0,2).map(n=>n.target)]));
      console.log(w,label,JSON.stringify(violations));
      if(violations.length)errors.push(violations);
    };
    p.setDefaultTimeout(4500);
    const btn=name=>p.getByRole("button",{name,exact:true}).first();
    const click=async name=>btn(name).click();
    const first=()=>p.locator(".product strong").first().textContent();
    await capture("main");
    await click("사용 가이드");await p.keyboard.press("Escape");
    await click("재고 CSV 업로드");
    const file=p.locator('input[type=file]');
    await file.setInputFiles({name:"bad.csv",mimeType:"text/csv",buffer:Buffer.from("abc,def")});
    await p.locator("dialog").getByRole("alert").waitFor();
    const [stock]=await Promise.all([p.waitForEvent("download"),click("샘플 CSV 다운로드")]);
    await file.setInputFiles({name:"test.csv",mimeType:"text/csv",buffer:await readFile(await stock.path())});
    await p.getByText(/test\.csv/).first().waitFor();
    await click("초기화");
    await click("6월");await p.getByText(/여름 준비/).first().waitFor();
    const June=await p.locator(".seasonFocus").innerText();
    await click("해외 직구");
    assert.notEqual(await p.locator(".seasonFocus").innerText(),June);
    await p.reload({waitUntil:"networkidle"});
    assert.equal(await btn("해외 직구").getAttribute("aria-pressed"),"true");
    await click("3월");
    const product=await first();
    await click("이 순서대로 바로 배치");
    assert.notEqual(await first(),product);
    await click("되돌리기");assert.equal(await first(),product);
    await p.locator(".product").first().click();
    assert.equal(await p.locator(".chosen").count(),1);
    await p.locator(".detailLink").click();
    await p.locator(".question").first().waitFor();await p.keyboard.press("Escape");
    const next=await p.locator(".next b").first().textContent(); const nextScore=await p.locator(".meter b").last().textContent();
    await click("이 상품으로 바로 교체");
    assert.equal(await p.locator(".meter b").first().textContent(),nextScore);
    assert.ok(next.endsWith(await first()));const replaced=await first();assert.notEqual(replaced,product);
    assert.equal(await first(),replaced);
    await click("임시저장");
    await p.getByLabel("진열안 이름").fill("3월 체험안");await click("저장하기");
    await p.reload({waitUntil:"networkidle"});
    assert.equal(await first(),replaced);
    await click("초기화");
    await click("저장함 1");await p.getByText("3월 체험안",{exact:true}).click();
    assert.equal(await first(),replaced);
    const [csv]=await Promise.all([p.waitForEvent("download"),click("진열안 CSV")]);
    const text=await readFile(await csv.path(),"utf8");
    assert.ok(text.includes(replaced)&&text.includes("가상 응답")&&text.includes("권장 순서"));
    await click("저장함 1");await click("3월 체험안 삭제");await click("3월 체험안 삭제");
    await p.keyboard.press("Escape");await btn("저장함 0").waitFor();
    await p.getByLabel("경쟁 브랜드",{exact:true}).fill("다이슨, 드리미, 없는브랜드");
    await click("직접 비교");
    await p.getByText("예시에 없는 브랜드입니다.").waitFor();
    assert.equal(await p.locator(".rival").count(),8);
    await capture("changed");
    await p.getByLabel("상품 분류").selectOption("products-home-air");
    await p.waitForURL("**/category/products-home-air**");
    await p.getByText("퓨리케어 360",{exact:true}).first().waitFor();
    await p.getByRole("link",{name:"상세",exact:true}).first().click();
    await p.waitForURL("**/brand/**");await p.locator("h1").waitFor();
    assert.ok((await p.locator("h1").innerText()).includes("추천 출처"));
    await p.close();
  }
  for(const path of ["/","/category/products-home-air","/brand/dyson-2","/category/products-office","/robots.txt","/opengraph-image"]){
    const r=await fetch(base+path);assert.equal(r.status,200);
    if(path==="/robots.txt")assert.match(await r.text(),/Allow: \//);
    else if(path==="/opengraph-image")assert.match(r.headers.get("content-type"),/image\/png/);
    else {const html=await r.text();assert.ok(html.includes('og:image')&&!html.includes('noindex')&&html.includes('<h1'));}
  }
  const post=origin=>fetch(base+"/api/compare",{method:"POST",headers:{Origin:origin,"content-type":"application/json"},body:"{}"});
  assert.equal((await post("https://example.org")).status,403);
  assert.equal((await post(base)).status,503);
  assert.deepEqual(errors,[]);
  console.log("주요 동작과 최초 HTML 검사 통과");
} finally {await browser.close();}


