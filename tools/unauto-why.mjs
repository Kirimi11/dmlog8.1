// 使い方：node tools/unauto-why.mjs <カード名>…：本文と、どのきっかけ（モード・見張り）で「手で／相手に頼む／覚えておく／聞く」が残るかを出す
// usage: node /tmp/sc/why.mjs <cardname>  → show modes producing manual/opp/note/ask
const R=process.cwd()+"/";const fs=await import("fs");
const E=await import(R+"src/effects.js");
const texts=JSON.parse(fs.readFileSync(R+"public/cards-text.json","utf8"));const cards=JSON.parse(fs.readFileSync(R+"public/cards.json","utf8"));
const byName=new Map((Array.isArray(cards)?cards:Object.values(cards)).map(x=>[x.n,x]));
const MODES=[...new Set((E.trigKindsS1?E.trigKindsS1():["creature","attack","leave","destroy","start","end"]).concat("spell"))];const WATCH=["enterWatchers","leaveWatchers","manaWatchers","shieldWatchers","bwinWatchers","oppUseWatchers","oppDiscardWatchers"].filter(k=>typeof E[k]==="function");
for(const n of process.argv.slice(2)){const base=byName.get(n)||{};const card={...base,n,t:base.t||"クリーチャー",e:(texts[n]||[""])[0]};
console.log("##",n,"\n",card.e.slice(0,600));
for(const m of MODES){let r;try{r=E.effectsOf(card,m);r=r&&r.steps}catch(e){continue}const hits=[];const w=v=>{if(!v||typeof v!=="object")return;if(Array.isArray(v))return v.forEach(w);if(["manual","opp","ask"].includes(v.k)||(v.k==="note"&&v.memo))hits.push(v.k+":"+(v.text||"").slice(0,120));for(const k in v)if(v[k]&&typeof v[k]==="object")w(v[k])};w(r);if(hits.length)console.log(" ["+m+"]",hits.join(" | "))}for(const k of WATCH){const hits=[];const w=v=>{if(!v||typeof v!=="object")return;if(Array.isArray(v))return v.forEach(w);if(["manual","opp","ask"].includes(v.k)||(v.k==="note"&&v.memo))hits.push(v.k+":"+(v.text||"").slice(0,120));for(const kk in v)if(v[kk]&&typeof v[kk]==="object")w(v[kk])};try{w(E[k](card))}catch{}if(hits.length)console.log(" ["+k+"]",hits.join(" | "))}}
