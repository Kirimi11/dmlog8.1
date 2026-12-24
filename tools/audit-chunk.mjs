// 点検の束を作る：audit-pack の packs.json（/tmp/w）→ /tmp/w/ch/*.txt。A＝出た時/唱えた時/攻撃時、B＝常在・コスト・置換、C＝きっかけ・読み取りなし。1＝印あり、2＝印なし
import fs from "node:fs";
const P=JSON.parse(fs.readFileSync("/tmp/w/packs.json"));
const KWONLY=/^(W・ブレイカー|T・ブレイカー|Q・ブレイカー|S・トリガー|ブロッカー|スピードアタッカー|マッハファイター|スレイヤー|ガードマン|G・ストライク|EXライフ|ジャストダイバー|#|R|パワーアタッカー#|パワード・ブレイカー|ワールド・ブレイカー)$/;
const grp=p=>{const ks=Object.keys(p.r);const main=ks.filter(k=>!/^(evoInfo|evoLineA14|keywordsOf|breakCount|hasStrig|h2|kris|bz|twin|typesPJ|is[A-Z])/.test(k));
 if(main.some(k=>/^E:(creature|strig|spell|attack)$/.test(k))) return "A";
 if(main.some(k=>/^E:|Watcher|^oppEnter|^atkend|trig/i.test(k))) return "C";
 if(!ks.length) return "C";
 return "B";};
let id=0;const G={A:[],B:[],C:[]};
for(const p of P){if(KWONLY.test(p.k)){continue}p.id=++id;p.g=grp(p);G[p.g].push(p)}
const line=p=>{const l=p.l.replace(/（[^（）]{12,}）/g,"").replace(/\n/g," ⏎");const seen=new Map();for(const k in p.r){if(/^(isSpell|h2|kris|bzCiv|twinCiv|typesPJ|isMulti)/.test(k))continue;const v=p.r[k];if(!seen.has(v))seen.set(v,[]);seen.get(v).push(k)}
 return `#${p.id} ${p.names.length>1?p.names.length+"枚 ":""}${p.n}${p.f?"(下面)":""}｜${l}\n  ${[...seen].map(([v,k])=>k.slice(0,3).join("+")+"="+v.slice(0,900)).join(" ； ")||"（読み取りなし）"}${p.m.length?"  ⚠"+[...new Set(p.m)].join(","):""}${(p.m.length||!Object.keys(p.r).length)&&(p.s||[]).length?"  SRC "+p.s.join("/"):""}`};
const rank=p=>Math.min(1e9,...[p.o??1e9]);
import path from "node:path";fs.mkdirSync("/tmp/w/ch",{recursive:true});
const cards=JSON.parse(fs.readFileSync("/home/claude/dmlog8.1/public/cards.json"));const by=new Map((Array.isArray(cards)?cards:Object.values(cards)).map(x=>[x.n,x]));
let man=[];
for(const g of ["A","B","C"])for(const pri of [1,2]){const a=G[g].filter(p=>(p.m.length>0)===(pri===1)).sort((x,y)=>(by.get(x.n)?.o??9e9)-(by.get(y.n)?.o??9e9));let buf=[],len=0,k=0;const flush=()=>{if(!buf.length)return;k++;const f=`${g}${pri}-${String(k).padStart(2,"0")}`;fs.writeFileSync(`/tmp/w/ch/${f}.txt`,buf.join("\n"));man.push(f+" "+buf.length+"件 "+len);buf=[];len=0};for(const p of a){const t=line(p);buf.push(t);len+=t.length;if(len>45000)flush()}flush()}
console.log(man.join("\n"));fs.writeFileSync("/tmp/w/units.json",JSON.stringify(P));
