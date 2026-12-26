import fs from "node:fs";import {execSync} from "node:child_process";
process.chdir(new URL("../..", import.meta.url).pathname); // 試した質問とほとんど同じ文の質問を、done.json に「同じ質問」として書く（node tools/qa/dedup.mjs w）
const Q=JSON.parse(fs.readFileSync("public/qa.json")).q,D=JSON.parse(fs.readFileSync("tools/qa/done.json"));
const did=new Set(Object.keys(D));for(const f of fs.readdirSync("tools/qa").filter(x=>/^s-.*mjs$/.test(x)))for(const m of fs.readFileSync("tools/qa/"+f,"utf8").matchAll(/\bq: (\d{5})/g))did.add(m[1]);
for(const m of execSync("rg -o --no-filename -g '!tools/qa' -g '!node_modules' '\\b[1-4][0-9]{4}\\b' src tools docs CLAUDE.md PROGRESS.md; true",{maxBuffer:1e8}).toString().split("\n"))did.add(m);
const nz=t=>String(t).normalize("NFKC").replace(/類似例[\s\S]*/,"").replace(/バトルゾーン/g,"場").replace(/[\s《》≪≫「」『』、。,.!?:\/（）()«»]/g,"");
const tg=t=>{const s=new Set();for(let i=0;i+2<t.length;i++)s.add(t.slice(i,i+3));return s};
const A=Q.map(x=>({no:String(x[0]),old:!!x[4]||!x[1],q:tg(nz(x[2])),a:tg(nz(x[3]))}));
const idx=new Map();A.forEach((x,i)=>{if(did.has(x.no))for(const g of x.q){let l=idx.get(g);if(!l)idx.set(g,l=[]);l.push(i)}});
let n=0;const out=[];
for(const x of A){if(did.has(x.no))continue;const c=new Map();for(const g of x.q){const l=idx.get(g);if(l&&l.length<400)for(const i of l)c.set(i,(c.get(i)||0)+1)}
let b=0,bi=-1;for(const [i,k] of c){const j=k/(x.q.size+A[i].q.size-k);if(j>b)b=j,bi=i}
if(b>=0.55){let k=0;for(const g of x.a)if(A[bi].a.has(g))k++;const ja=k/(x.a.size+A[bi].a.size-k||1);if(b>=0.85||(b>=0.72&&ja>0.3)||ja>0.7){n++;out.push([x.no,A[bi].no,b.toFixed(2),ja.toFixed(2)])}}}
console.log(n);const lo=out.filter(o=>+o[2]<0.8||+o[3]<0.35);console.log(lo.length,lo.slice(0,200).filter((_,i)=>i%Math.ceil(lo.length/12)===0).map(o=>{const f=no=>Q.find(q=>String(q[0])===no);return o.join(" ")+"\n  "+String(f(o[0])[2]).replace(/\s/g,"").slice(0,90)+"→"+String(f(o[0])[3]).slice(0,40)+"\n  "+String(f(o[1])[2]).replace(/\s/g,"").slice(0,90)+"→"+String(f(o[1])[3]).slice(0,40)}).join("\n"));
if(process.argv[2]==="w"){for(const o of out)D[o[0]]="同じ質問："+o[1];fs.writeFileSync("tools/qa/done.json","{\n"+Object.entries(D).map(([k,v])=>JSON.stringify(k)+": "+JSON.stringify(v)).join(",\n")+"\n}\n")}
