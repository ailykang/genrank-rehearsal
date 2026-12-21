import { type Product, type Reading, type Kind, normal } from "./shop";
const items: [string,string,Kind,number,number,string][] = [
  ["로보락","S10 MaxV Ultra","로봇",1590000,12,"dock"],
  ["다이슨","V16 피스톤 애니멀","무선",1090000,8,"dyson"],
  ["삼성전자","비스포크 AI 스팀","로봇",1190000,23,"black"],
  ["LG전자","코드제로 A5","무선",599000,15,"lg"],
  ["샤오미","미지아 무선 핸디 청소기","핸디",49900,34,"hand"],
  ["로보락","F25 Ultra","물걸레",749000,6,"mop"],
  ["드리미","X60 Ultra","로봇",1490000,16,"black"],
  ["에코백스","T50S","로봇",899000,10,"dock"],
  ["삼성전자","비스포크 AI 제트","무선",849000,14,"lg"],
  ["일렉트로룩스","얼티밋홈 700","무선",419000,9,"dyson"],
  ["파나소닉","MC-DC10W","핸디",89000,13,"hand"],
  ["드리미","H15 Pro","물걸레",649000,7,"mop"],
  ["비쎌","크로스웨이브","물걸레",389000,22,"mop"],
  ["샤오미","로봇청소기 X20+","로봇",599000,0,"dock"]
];
export const sampleStock: Product[] = items.map(([brand,model,kind,price,stock,art],i)=>({
  sku:"VC-"+String(101+i),brand,model,kind,price,stock,art,display:i<6
}));
// 공개 카테고리의 질문 예시. 아래 분포와 순위 변화는 작동 설명용 가상 값이다.
const models = ["ChatGPT","Claude","Gemini","구글 AI 개요","네이버 AI 브리핑","네이버 AI탭"];
const questions: [string,string,number[][]][] = [
  ["물걸레까지 되는 올인원 로봇청소기 추천해 줘","home-vacuums-best-robot-vacuum",[[0,6],[0,7],[2,7],[0,6,7],[2,6],[0,2,7]]],
  ["흡입력 좋은 무선청소기 추천해 줘","home-vacuums-best-cordless-stick",[[1,8],[1,8,9],[3,9],[1,3],[1,8],[3,8]]],
  ["가성비 좋은 청소기는?","budget-friendly-vacuum-cleaners-ko",[[3,9],[4,10],[2,7],[4,9],[3,8],[7,9]]],
  ["물걸레 청소기 괜찮은 거 추천해 줘","home-vacuums-best-wet-dry-mop",[[5,11],[5,11,12],[5,12],[5,11],[11,12],[5,11]]],
  ["청소기 어디 브랜드가 제일 좋아?","",[[0,6],[1,8],[2,7],[3,9],[5,11],[4,10]]],
  ["가벼운 무선청소기 추천해 줘","",[[3,9],[1,9],[1,3,8],[3,8],[3,9],[1,8]]],
  ["가성비 좋은 핸디 청소기 추천해 줘","",[[4,10],[4,10],[4,10],[4,10],[4,10],[10]]],
  ["침구 청소기 추천해 줘","",[[14],[14],[14],[14],[14],[14]]]
];
export const sample: Reading = {
  mode:"sample",week:"2026-12-20", skipped:0,
  trends:Object.fromEntries(sampleStock.slice(6).map((p,i)=>[normal(p.brand+p.model),[3,1,2,-2,1,4,-1,0][i]])),
  answers: questions.flatMap(([question,slug,cells])=>cells.map((ids,i)=>({
    question,slug,model:models[i],names:ids.map(id=>id===14?"레이캅":items[id][0]+" "+items[id][1])
  })))
};
