import {ImageResponse} from "next/og";
export const alt="품절 리허설 진열 순서 가이드";
export const size={width:1200,height:630};
export const contentType="image/png";
export default async function Image(){
 const font=await import("node:fs/promises").then(f=>f.readFile(process.cwd()+"/node_modules/pretendard/dist/public/static/Pretendard-Bold.otf"));
 return new ImageResponse(<div style={{display:"flex",flexDirection:"column",background:"#103b36",color:"white",height:"100%",width:"100%",padding:92,fontFamily:"Pretendard"}}>
 <div style={{fontSize:42,color:"#94e7ca"}}>품절 리허설</div><div style={{fontSize:82,marginTop:55}}>이번 달 진열 순서 기획 가이드</div>
 <div style={{display:"flex",gap:18,marginTop:62}}>{["현재 진열","품절되면","바꾼 뒤"].map((s,i)=><div key={s} style={{display:"flex",background:["#f6f8f4","#ffbd94","#91e8c9"][i],color:"#103b36",padding:32,borderRadius:18,fontSize:40,width:[310,220,360][i]}}>{s}</div>)}</div></div>,{...size,fonts:[{name:"Pretendard",data:font,weight:700}]});
}
