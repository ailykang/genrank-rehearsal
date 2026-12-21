import { category, type Kind, type Product, type Reading } from "./shop";
import { sample, sampleStock } from "./sample";

export const air = "products-home-air";
export const departments = [
  {key:category, title:"청소기·로봇청소기"},
  {key:air,title:"공기청정기·냉난방 가전"}
];
export const brandSlugs: Record<string,string> = {
  로보락:"로보락", 다이슨:"dyson-2", 삼성전자:"samsung-electronics-2", LG전자:"lg전자",
  드리미:"dreame", 위닉스:"위닉스", 코웨이:"코웨이", 샤오미:"xiaomi",
  에코백스:"에코백스", 일렉트로룩스:"일렉트로룩스", 파나소닉:"파나소닉", 비쎌:"bissell"
};
export const sourceURL=(key:string)=>"https://www.genrank.com/ko-kr/c/"+encodeURIComponent(key);
export const brandURL=(slug:string)=>"https://www.genrank.com/ko-kr/e/"+encodeURIComponent(slug);
export const channels=["ChatGPT","Claude","Gemini","구글 AI 개요","네이버 AI 브리핑","네이버 AI탭"];

const calendar:[string,string,string,Kind,Kind][]=[
 ["새해·신년 세일","설 사전예약","겨울 간식, 다이어리, 방한용품, 스키, 피부 보습","핸디","난방기"],
 ["설 연휴·졸업","밸런타인데이","설 선물세트, 졸업·입학 선물, 신학기 가구·가전, 이사","로봇","공기청정기"],
 ["신학기·봄맞이","화이트데이","신학기 용품·IT 기기, 봄 신상 의류, 공기청정기, 봄 정기 세일","무선","공기청정기"],
 ["벚꽃 나들이","혼수·이사","피크닉·도시락, 봄 아우터·리빙, 혼수·이사 가전, 벚꽃 여행","로봇","공기청정기"],
 ["가정의 달","5월 연휴·동행축제","어린이날 완구, 어버이날 효도 가전, 가족 외식·여행, 여름 가전 사전예약","로봇","선풍기"],
 ["여름 준비·장마","해외 직구","여름 의류, 선풍기, 제습기, 빙수·아이스크림, 워터파크, 다이어트","물걸레","제습기"],
 ["여름휴가·방학","프라임데이","복날 보양식, 수영복, 냉감 가전, 여름 시즌오프","핸디","선풍기"],
 ["여름방학·2학기","추석 사전예약","말복 보양, 개학·2학기 학습 준비, 가을 미리보기","무선","제습기"],
 ["추석 연휴·가을맞이","동행축제","추석 선물세트, 가을 의류, 환절기 보습, 혼수, 캠핑·단풍 여행","로봇","가습기"],
 ["단풍·가을 축제","할로윈·코세페 예고","캠핑·등산, 트렌치코트, 경량 패딩, 가습기, 가을 정기 세일","핸디","가습기"],
 ["수능·블랙프라이데이","코세페·김장","김장 가전, 방한용품, 패딩, 빼빼로데이, 연말 여행, 특가전","물걸레","난방기"],
 ["크리스마스","연말 결산 세일","케이크, 파티룩, 다이어리, 스키, 해맞이 여행, 재고 정리","무선","난방기"]
];
// 둘째 행사를 골랐을 때 가정할 품목. 월별 판매 실적이 아닌 편집 가능한 시연 기준.
const extraFocus:[Kind,Kind][]=[
 ["로봇","가습기"],["핸디","가습기"],["핸디","선풍기"],["무선","제습기"],
 ["무선","공기청정기"],["핸디","선풍기"],["로봇","제습기"],["로봇","공기청정기"],
 ["물걸레","공기청정기"],["무선","난방기"],["로봇","가습기"],["물걸레","가습기"]
];
export type ThemeMeta = {
  title: string;
  key: string;
  examples: string[];
  brandNotes: Record<string, { slug: string; note: string }>;
  sampleQuestions: string[];
};
export const themes: Record<
  "skin" | "office" | "pc" | "camp" | "toys" | "trip" | "shop" | "cake",
  ThemeMeta
> = {
  skin: {
    title: "스킨케어",
    key: "products-beauty-skincare",
    examples: ["라운드랩", "닥터지", "에스트라"],
    brandNotes: {
      라운드랩: { slug: "라운드랩", note: "환절기 수분·진정 라인 중심 자주 언급" },
      닥터지: { slug: "닥터지", note: "민감성 피부 장벽·선케어 질문 상위" },
      에스트라: { slug: "에스트라", note: "건조·아토피 보습 크림 추천 빈도 높음" },
    },
    sampleQuestions: [
      "환절기 민감성 피부에 자극 적은 보습 크림 추천해 줘",
      "가을 건조할 때 쓰기 좋은 수분 토너·로션 조합은?",
      "피부 장벽 무너졌을 때 더마 스킨케어 브랜드 비교해 줘",
    ],
  },
  office: {
    title: "사무·학용품",
    key: "products-office",
    examples: ["모나미", "모닝글로리", "펜텔"],
    brandNotes: {
      모나미: { slug: "모나미", note: "신학기 기본 필기구·가성비 세트 대표 언급" },
      모닝글로리: { slug: "모닝글로리", note: "다이어리·노트·문구 선물세트 탐색 상위" },
      펜텔: { slug: "펜텔", note: "수험생·직장인용 저중심 샤프·젤펜 강세" },
    },
    sampleQuestions: [
      "신학기 학생용으로 필기감 좋은 볼펜·샤프 추천해 줘",
      "새해 다이어리랑 노트 구성 탄탄한 문구 브랜드는?",
      "장시간 필기해도 손 안 아픈 수험생용 필기구 비교",
    ],
  },
  pc: {
    title: "컴퓨터·노트북",
    key: "products-electronics-computers",
    examples: ["LG전자", "삼성전자", "Apple"],
    brandNotes: {
      LG전자: { slug: "lg전자", note: "대학생 초경량 노트북(그램) 질문 최상위" },
      삼성전자: { slug: "samsung-electronics-2", note: "갤럭시 생태계·AS 접근성 강점 언급" },
      Apple: { slug: "apple", note: "배터리·영상 편집·개발 작업 추천 비중 높음" },
    },
    sampleQuestions: [
      "대학생 신학기 휴대하기 가벼운 노트북 추천해 줘",
      "150만 원대 가성비 사무용·강의용 노트북 비교",
      "블랙프라이데이·졸업 시즌에 사기 좋은 노트북 브랜드는?",
    ],
  },
  camp: {
    title: "캠핑·등산 장비",
    key: "products-sports-camping",
    examples: ["코베아", "스노우피크", "콜맨"],
    brandNotes: {
      코베아: { slug: "코베아", note: "입문용 텐트·버너·국내 AS 편의성 강점" },
      스노우피크: { slug: "스노우피크", note: "프리미엄 감성 캠핑·티타늄 기어 상위" },
      콜맨: { slug: "콜맨", note: "가족 오토캠핑·체어·랜턴 가성비 추천" },
    },
    sampleQuestions: [
      "봄·가을 초보 가족 캠핑용 원터치 텐트 추천해 줘",
      "단풍 시즌 백패킹·등산에 챙길 경량 장비 브랜드는?",
      "감성 캠핑 테이블·체어 내구성 좋은 브랜드 비교",
    ],
  },
  toys: {
    title: "장난감",
    key: "products-baby-toys",
    examples: ["레고", "손오공", "영실업"],
    brandNotes: {
      레고: { slug: "레고", note: "연령대별 창의 블록·어린이날 선물 최다 언급" },
      손오공: { slug: "손오공", note: "캐릭터 완구·변신 로봇 시즌 검색 상위" },
      영실업: { slug: "영실업", note: "유아·초등 인기 애니메이션 완구 강세" },
    },
    sampleQuestions: [
      "어린이날 초등학생 선물로 실패 없는 장난감 추천해 줘",
      "5~7세 아이 집중력 키우는 조립 블록 브랜드 비교",
      "가정의 달 조카 선물 예산 5만 원대 인기 완구는?",
    ],
  },
  trip: {
    title: "여행사·예약",
    key: "services-travel-booking",
    examples: ["하나투어", "여기어때", "야놀자"],
    brandNotes: {
      하나투어: { slug: "하나투어", note: "연휴·여름휴가 해외 패키지·항공 묶음 질문 상위" },
      여기어때: { slug: "여기어때", note: "국내 숙소·호캉스·장마철 주말 특가 추천 강세" },
      야놀자: { slug: "야놀자", note: "국내 펜션·레저 티켓·즉시 할인 예약 비중 높음" },
    },
    sampleQuestions: [
      "5월 연휴 가족 해외여행 패키지 믿을 만한 여행사 추천해 줘",
      "장마철·여름휴가 국내 호캉스 특가 잘 나오는 숙소 예약 앱은?",
      "성수기 항공권·숙소 묶음 할인 비교하기 좋은 플랫폼 알려 줘",
    ],
  },
  shop: {
    title: "쇼핑 앱·오픈마켓",
    key: "software-ecommerce-shopping",
    examples: ["쿠팡", "네이버쇼핑", "11번가"],
    brandNotes: {
      쿠팡: { slug: "쿠팡", note: "익일 배송·생필품·가전 빠른 교체 질문 최상위" },
      네이버쇼핑: { slug: "네이버쇼핑", note: "가격 비교·멤버십 적립·브랜드스토어 강점" },
      "11번가": { slug: "11번가", note: "해외 직구·대형 세일 시즌 쿠폰 탐색 언급" },
    },
    sampleQuestions: [
      "대형 세일 기간에 가전·생필품 최저가 비교하기 좋은 쇼핑 앱은?",
      "해외 직구·사전예약 혜택이 가장 잘 나오는 오픈마켓 추천해 줘",
      "빠른 배송이랑 멤버십 적립 기준으로 어디가 유리한지 비교해 줘",
    ],
  },
  cake: {
    title: "카페·베이커리",
    key: "places-cafes",
    examples: ["파리바게뜨", "투썸플레이스", "뚜레쥬르"],
    brandNotes: {
      파리바게뜨: { slug: "파리바게뜨", note: "접근성·기념일 사전예약 케이크 질문 상위" },
      투썸플레이스: { slug: "투썸플레이스", note: "홀케이크·디저트 선물 만족도 추천 비중 높음" },
      뚜레쥬르: { slug: "뚜레쥬르", note: "시즌 한정 케이크·할인 제휴 비교 언급" },
    },
    sampleQuestions: [
      "화이트데이·크리스마스 사전예약 케이크 맛있는 브랜드 추천해 줘",
      "선물용 홀케이크 퀄리티 좋은 베이커리·카페 프랜차이즈 비교",
      "연말 모임에 들고 가기 좋은 디저트 케이크 어디가 인기야?",
    ],
  },
};
const links:[keyof typeof themes,keyof typeof themes][]=[
 ["office","shop"],["pc","cake"],["pc","cake"],["camp","shop"],["toys","trip"],["trip","shop"],
 ["trip","shop"],["office","shop"],["skin","camp"],["camp","shop"],["pc","shop"],["cake","office"]
];
export const seasons=calendar.map(([name,event,keywords,vac,climate],i)=>({
  month:i+1,name,event,keywords,focus:{[category]:vac,[air]:climate},
  extra:{[category]:extraFocus[i][0],[air]:extraFocus[i][1]}, themes:links[i].map(k=>themes[k])
}));
const appliance:[string,string,Kind,number][]=[
 ["LG전자","퓨리케어 360","공기청정기",629000],["다이슨","쿨 타워","선풍기",479000],
 ["위닉스","뽀송 16L","제습기",389000],["샤오미","스마트 가습기","가습기",75000],
 ["다이슨","핫앤쿨","난방기",659000],["삼성전자","블루스카이","공기청정기",345000],
 ["코웨이","에어메가","공기청정기",369000],["샤오미","스마트 스탠드","선풍기",129000],
 ["LG전자","휘센 오브제","제습기",499000],["위닉스","올바른 가습기","가습기",185000],
 ["샤오미","스마트 히터","난방기",115000],["위닉스","제로","공기청정기",225000]
];
const airStock:Product[]=appliance.map(([brand,model,kind,price],i)=>({
  sku:"AC-"+(101+i),brand,model,kind,price,stock:8+(i*7)%21,display:i<6
}));
const airAnswers=appliance.slice(0,6).flatMap(([brand,model,kind],i)=>channels.map((channel,j)=>({
  model:channel,slug:"",question:(i===5?"작은 방에 좋은 ":"가족이 쓰기 좋은 ")+kind+" 추천해 줘",
  names:[...(j!==5?[brand+" "+model]:[]),...(j!==2 ? [appliance[i+6].slice(0,2).join(" ")]:[])]
})));
function leaders(names:string[]){
  return names.map((name,i)=>({name,rank:i+1,id:brandSlugs[name],slug:brandSlugs[name],previous_rank:[2,1,5,4,3,7,6,8,9,10,11,12][i]}));
}
export function catalog(key:string){
  const climate=key===air;
  const reading:Reading={...sample,answers:climate?airAnswers:sample.answers,leaders:leaders(climate?
    ["LG전자","위닉스","다이슨","코웨이","삼성전자","샤오미"]:
    ["로보락","다이슨","삼성전자","LG전자","드리미","샤오미","에코백스","일렉트로룩스","파나소닉","비쎌"])};
  return {reading,stock:climate?airStock:sampleStock};
}
