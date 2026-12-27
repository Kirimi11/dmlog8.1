// 記録・分析・デッキ・設定の画面を、ブラウザなしで押して回る（node tools/screens/run.mjs owner|deck|all [書き出しファイル]）。押す手順は steps.mjs、データは架空の sample.json
import {register} from 'node:module';register('./hooks.mjs',import.meta.url);
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';const ROOT=fileURLToPath(new URL('../../',import.meta.url));
class Storage{constructor(){Object.defineProperty(this,'m',{value:new Map()})}getItem(k){return this.m.has(k)?this.m.get(k):null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}clear(){this.m.clear()}key(i){return [...this.m.keys()][i]??null}get length(){return this.m.size}}globalThis.Storage=Storage;const mem=()=>new Storage();
const g=globalThis,def=(k,v)=>Object.defineProperty(g,k,{value:v,configurable:true,writable:true});
def('localStorage',mem());def('sessionStorage',mem());
const L=new Map();const win={addEventListener:(t,f)=>{(L.get(t)||L.set(t,[]).get(t)).push(f)},removeEventListener(){},dispatchEvent(e){(L.get(e.type)||[]).forEach(f=>f(e));return true},scrollTo(){},confirm:()=>{confirms++;return true},alert(){},innerWidth:390,innerHeight:844,location:{search:'',href:'http://x/',origin:'http://x',reload(){}},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),localStorage:g.localStorage,setTimeout,clearTimeout,setInterval,clearInterval,scrollY:0,devicePixelRatio:2};let confirms=0;
def('window',win);def('location',win.location);def('matchMedia',win.matchMedia);
const el=()=>({style:{},setAttribute(){},appendChild(){},remove(){},click(){},getContext:()=>null,addEventListener(){},removeEventListener(){},scrollIntoView(){},focus(){},querySelector:()=>null});
def('document',{getElementById:()=>el(),createElement:el,body:{...el(),style:{}},documentElement:{style:{},...el()},head:el(),addEventListener(){},removeEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],visibilityState:'visible',fonts:{ready:Promise.resolve()}});
def('navigator',{userAgent:'iPhone',onLine:true,storage:{},serviceWorker:undefined,clipboard:{}});
def('IntersectionObserver',class{constructor(f){this.f=f}observe(t){setTimeout(()=>this.f([{isIntersecting:true,target:t}]),0)}unobserve(){}disconnect(){}});def('ResizeObserver',class{observe(){}disconnect(){}});def('requestAnimationFrame',f=>setTimeout(()=>f(Date.now()),5));def('cancelAnimationFrame',clearTimeout);def('CustomEvent',class{constructor(t,o){this.type=t;this.detail=o&&o.detail}});def('Event',class{constructor(t){this.type=t}});def('Worker',class{postMessage(){}terminate(){}});def('Image',class{});
const pub=ROOT+'public';def('fetch',async(u)=>{const p=pub+String(u).replace(/^https?:\/\/[^/]+/,'').replace(/\?.*$/,'');if(fs.existsSync(p)&&fs.statSync(p).isFile()){const t=fs.readFileSync(p,'utf8');return{ok:true,status:200,json:async()=>JSON.parse(t),text:async()=>t}}return{ok:false,status:404,json:async()=>({}),text:async()=>''}});
process.on('unhandledRejection',e=>{bad.push('unhandled '+(e&&e.stack||e).toString().slice(0,300))});const bad=[];
const role=process.argv[2]||'owner';
if(role!=='all'){localStorage.setItem('dmlog_deck_on','1')}
if(role==='owner'){for(const k of ['dmlog_lab'])localStorage.setItem(k,'1');const lk=fs.readFileSync(ROOT+'src/cpuLock.js','utf8');const m=lk.match(/const ON = [^\n]*/);globalThis.__ON=m&&m[0]}
const {default:R,mount,text,all,state}=await import('./react.mjs');
const B=await import('../../src/BattleRecord.jsx');
if(role==='owner'){const f=eval('('+__ON.replace('const ON = ','').replace(/;.*/,'')+')');for(const k of ['build','train'])localStorage.setItem(f(k),'1');for(const k of ['deck','lab','build','train'])localStorage.setItem('dmlog_unlock_'+k,'test')} // 12-27：持ち主だけの物は、全部の機能の券がある端末にだけ出る
const d=JSON.parse(fs.readFileSync(process.argv[3]||new URL('./sample.json',import.meta.url),'utf8'));
const put=(k,v)=>win.storage.set(k,JSON.stringify(v),false);
d.matches[0].keyCards=['見本カード'];d.matches[0].note='見本のメモ';
await put('matches',d.matches);await put('tournament_points',d.tournamentPoints);
await put('deck_lists',[{id:'d1',name:'見本デッキ',cards:[{n:'ボルシャック・ドラゴン',q:4},{n:'天災 デドダム',q:4}],format:'original'},{id:'d2',name:'見本2',cards:[{n:'ボルシャック・ドラゴン',q:4}],format:'original'}]);
await put('saved_links',[{id:'l1',title:'見本サイト',url:'https://example.com'}]);
const app=await mount(R.createElement(B.default));
const T=()=>text(app.tree).replace(/\s+/g,' ');
const btn=(s,ex)=>all(app.tree,n=>(n.tag==='button'||n.tag==='a')&&(ex?text(n).trim()===s||n.p['aria-label']===s:(text(n).includes(s)||n.p['aria-label']===s)));
const click=async(s,ex,i=0)=>{const b=btn(s,ex)[i];if(!b){console.log('NG ボタンなし',s);ng++;return false}b.p.onClick&&b.p.onClick({stopPropagation(){},preventDefault(){}});await app.go();return true};
let ng=0;const ok=(c,m)=>{if(!c)ng++;console.log(c?'OK':'NG',m)};
const tab=(l)=>click(l,true);
export {app,T,btn,click,ok,tab,state,text,all,bad};
await import('./steps.mjs').then(m=>m.default({app,T,btn,click,ok,tab,state,text,all,role,conf:()=>confirms}));
ok(!state.errs.length&&!bad.length,'例外・おかしな値なし '+[...new Set([...state.errs,...bad])].slice(0,5).join(' | '));
console.log(ng?ng+' NG':'ALL OK',role);process.exit(ng?1:0);
