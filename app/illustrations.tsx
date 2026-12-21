import { useId } from "react";
import type {Product} from "../lib/shop";

export function EmptyBox(){
  return <svg className="parcel" width="220" height="140" viewBox="0 0 220 140" fill="none" aria-hidden="true">
    <ellipse cx="110" cy="118" rx="55" ry="9" fill="#eaeef3"/>
    <path d="M48 102C10 96 6 70 27 66c19-4 18 22 3 12C9 64 41 39 69 54m87-17c34-20 55 13 34 17s-5-33 20-23" stroke="#adb6c6" strokeWidth="1.6" strokeDasharray="4 5" strokeLinecap="round"/>
    <g strokeLinejoin="round" strokeWidth="1.5">
      <path d="M66 54l42-17 43 17-41 19z" fill="#f3ab6e" stroke="#d99052"/>
      <path d="M109 37v30L66 54z" fill="#d9894d"/>
      <path d="M66 54v45l44 22V73z" fill="#ffcf96" stroke="#e2a363"/>
      <path d="M110 73v48l41-21V54z" fill="#efa65c" stroke="#dc944e"/>
      <path d="M66 54L48 69l42 20 20-16z" fill="#ffe1b8" stroke="#e6a866"/>
      <path d="M110 73l17 17 42-21-18-15z" fill="#ffd5a4" stroke="#e6a365"/>
      <path d="M66 54L48 40l43-16 17 13z" fill="#ffddaf" stroke="#e5ae76"/>
      <path d="M108 37l17-14 44 17-18 14z" fill="#ffe8ca" stroke="#e7b67b"/>
    </g>
    <path d="M74 92l18 9v6l-18-9z" fill="#ef964f"/>
    <path d="M133 97v7m3-9v7m3-9v7m4-9v7" stroke="#ae6939" strokeWidth="1.8"/>
    <g stroke="#ff7046" strokeWidth="3" strokeLinecap="round"><path d="M108 22V10m-11 16-6-8m29 7 6-8"/></g>
    <circle cx="45" cy="104" r="3.2" fill="#ff7246"/><path d="M179 91v11m-5.5-5.5h11M32 32v7m-3.5-3.5h7" stroke="#b2c0d1" strokeWidth="2.4" strokeLinecap="round"/>
  </svg>
}

export function ProductArt({item}:{item:Product}){
  const id=useId().replace(/[^a-zA-Z0-9]/g,"");
  const gradients={
    silver:["#8f959f","#f0f0f0","#c6cbd1","#f8f8f8","#a1a7b0"],
    shell:["#b2b6bd","#f9fafb","#f1f2f4","#e7e8ea","#babec4"],
    black:["#13161c","#494c53","#30333a","#21252c","#090c12"],
    glass:["#373c49","#626975","#1f222c","#14161a","#494b53"],
    purple:["#37245b","#8962d2","#5034a8","#352380","#42257b"],
    copper:["#9b4223","#ffc17c","#eb793c","#bc5520","#e8864b"],
    green:["#324444","#78908a","#627875","#415552","#273836"]
  };
  const paint=(key:keyof typeof gradients)=>"url(#"+id+key+")";
  const art=item.art??({로봇:"dock",무선:"lg",물걸레:"mop",침구:"hand",핸디:"hand",공기청정기:"air",선풍기:"air",제습기:"air",가습기:"air",난방기:"air"}[item.kind]);
  const dark=art==="black", dyson=art==="dyson", wet=art==="mop";
  const shell=paint(dark?"black":"shell"),metal=paint("silver"),black=paint("black");
  const accent=paint(dyson?"copper":wet?"green":"silver");
  return <svg viewBox="0 0 224 152" aria-hidden="true" className="product-art" fill="none">
    <defs>
      {Object.entries(gradients).map(([k,colors])=><linearGradient key={k} id={id+k}>{colors.map((c,i)=><stop key={i} offset={i/4} stopColor={c}/>)}</linearGradient>)}
      <filter id={id+"shadow"} x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="3.5"/></filter>
    </defs>
    <ellipse cx={art==="hand"?105:109} cy="138" rx={art==="dock"||dark?67:51} ry="5" fill="#1f2b3c" opacity=".21" filter={"url(#"+id+"shadow)"}/>
    {(art==="dock"||dark)?<g transform={dark?"translate(217 0) scale(-1 1)":""}>
      <path d="M90 25Q90 20 96 18L118 9Q122 7 131 8L178 14Q184 15 184 20V111L154 128 90 117Z" fill={shell} stroke={dark?"#202329":"#adb1b7"}/>
      <path d="m94 20 27-11 59 7-23 12z" fill={dark?"#52565d":"#fff"}/>
      <path d="M91 22l66 6v94l-66-8z" fill={dark?"#33363b":"#f4f4f4"}/>
      <path d="M157 28l26-11v93l-26 14z" fill={dark?"#14171c":"#b8bdc3"}/>
      <path d="M92 40l65 6 26-12M92 75l65 7 26-13" stroke={dark?"#16181d":"#969ca6"} strokeWidth=".85"/>
      <path d="m92 73 65 7v43l-65-7z" fill="#252932"/>
      <path d="m95 77 58 6v35l-58-6z" fill="#0b0e12"/>
      <rect x="116" y="55" width="17" height="2" rx="1" fill={dark?"#aba99e":"#a4a8ac"}/>
      <path d="m166 41 8-4" stroke="#96c9ef" strokeWidth="1.5"/>
      <path d="M33 107C33 81 144 81 144 107v14c0 27-111 27-111 0z" fill={shell} stroke={dark?"#171a20":"#b1b5bd"}/>
      <path d="M34 113q4 15 57 15t52-15v7c-6 21-105 21-109 0z" fill="#20232a"/>
      <ellipse cx="88.5" cy="106" rx="55.5" ry="19" fill={dark?"#484c52":"#fff"} stroke={dark?"#262931":"#ccd0d5"}/>
      <ellipse cx="88.5" cy="106" rx="51" ry="16.5" stroke={dark?"#676a70":"#dedfe1"}/>
      <path d="m52 95 56 25m-47-28 55 25" stroke={dark?"#5f6369":"#e6e7e9"} strokeWidth=".75"/>
      <rect x="81" y="92" width="28" height="9" rx="4" fill={dark?black:metal}/>
      <ellipse cx="95" cy="92" rx="14" ry="5" fill={dark?"#25272c":"#eceef0"} stroke={dark?"#666":"#c4c6ca"}/>
      <rect x="59" y="121" width="22" height="10" rx="4" fill="#141619"/><circle cx="69" cy="126" r="2.6" fill="#485568"/>
    </g>:art==="hand"?<g transform="rotate(35 110 78)">
      <rect x="82" y="1" width="47" height="94" rx="10" fill={paint("shell")} stroke="#afb5bb"/>
      <ellipse cx="105.5" cy="7" rx="22" ry="6" fill="#e9e9e9" stroke="#c7c9ca"/>
      <ellipse cx="105.5" cy="7" rx="17" ry="4" fill="#9ba0a6"/>
      <path d="M82 62h47" stroke="#b5b9be"/><rect x="98" y="20" width="13" height="25" rx="6.5" fill="#d4d8dc"/>
      <circle cx="104.5" cy="27" r="4.4" fill="#fff"/>
      <rect x="83" y="81" width="45" height="28" rx="3" fill={paint("glass")}/>
      <path d="M84 106h43l-9 14-3 30H96l-3-30z" fill={black}/>
      <path d="M88 84v19m4-19v19" stroke="#f1f2f6" opacity=".5"/>
      <path d="M96 149h19v7H96z" fill="#161a20"/>
    </g>:<g>
      <g transform={"translate(90 127) rotate("+(dyson?35:wet?17:29)+")"}>
        <rect x="-5" y="-103" width="10" height="109" rx="3" fill={accent}/>
        <rect x="-7" y="-16" width="14" height="18" rx="3" fill={black}/>
        {wet?<g>
          <rect x="-13" y="-127" width="26" height="42" rx="9" stroke={black} strokeWidth="7"/>
          <rect x="-17" y="-90" width="34" height="84" rx="13" fill={accent}/>
          <rect x="-12" y="-80" width="24" height="48" rx="8" fill={paint("glass")}/>
          <rect x="-8" y="-70" width="16" height="29" rx="3" fill="#93aeab" opacity=".4"/>
          <path d="M-7-72v26" stroke="#b9d6d6" opacity=".6"/>
        </g>:<g>
          <path d="M-8-128h30q6 0 6 8v28H13v-7h7v-21H-6" fill={black}/>
          <rect x="-16" y="-130" width="33" height="43" rx="6" fill={paint("glass")}/>
          <rect x="-13" y="-116" width="27" height="27" rx="3" fill={metal} opacity=".65"/>
          <rect x="-10" y="-117" width="20" height="22" fill={black} opacity=".45"/>
          <rect x="-19" y="-134" width="38" height="21" rx="6" fill={dyson?paint("purple"):black}/>
          <rect x="-15" y="-142" width="30" height="12" rx="5" fill={dyson?accent:metal}/>
          <rect x="-22" y="-123" width="44" height="9" rx="4.5" fill={dyson?metal:paint("silver")}/>
          <rect x="-9" y="-90" width="18" height="9" rx="2" fill={black}/>
          <rect x="1" y="-111" width="2" height="19" fill="white" opacity=".65"/>
          <rect x="14" y="-97" width="19" height="8" rx="2" fill={dyson?paint("purple"):black}/>
          {dyson&&[0,1,2,3,4,5].map(i=><circle key={i} cx={i*6-15} cy="-119" r="3" fill="#6e5c95"/>)}
        </g>}
      </g>
      <g transform="translate(89 128) rotate(-5)">
        <path d="M-36-2l18-8h37l15 6v12h-70z" fill={wet?accent:black}/>
        <rect x="-37" y="-3" width="72" height="14" rx="5" fill={dyson?paint("purple"):wet?accent:metal}/>
        <rect x="-32" y="1" width="60" height="7" rx="3" fill={dyson?"#d3314d":"#192129"}/>
        <path d="M-31 4h56" stroke={dyson?"#5688f9":"#818894"} strokeWidth="2"/>
        <rect x="-10" y="-11" width="19" height="10" rx="4" fill={black}/>
      </g>
    </g>}
  </svg>
}

