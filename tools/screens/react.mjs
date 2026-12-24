// 確認用の小さな描画（本物の React の代わり）
let cur=null,idx=0;const Frag=Symbol('Fragment'),Susp=Symbol('Suspense');let store=new Map(),effects=[];export const state={dirty:false,errs:[]};
const hook=(init)=>{const h=cur.hooks;if(idx>=h.length)h.push(init());return h[idx++]};
const same=(a,b)=>a&&b&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
export const useState=(i)=>{const h=hook(()=>{const o={v:typeof i==='function'?i():i};o.set=(n)=>{const v=typeof n==='function'?n(o.v):n;if(!Object.is(v,o.v)){o.v=v;state.dirty=true}};return o});return [h.v,h.set]};
export const useReducer=(r,i,f)=>{const h=hook(()=>{const o={v:f?f(i):i};o.d=(a)=>{const v=r(o.v,a);if(!Object.is(v,o.v)){o.v=v;state.dirty=true}};return o});return [h.v,h.d]};
export const useRef=(v)=>hook(()=>({current:v}));
export const useMemo=(f,d)=>{const h=hook(()=>({}));if(!same(h.d,d)){h.v=f();h.d=d}return h.v};
export const useCallback=(f,d)=>useMemo(()=>f,d);
export const useEffect=(f,d)=>{const h=hook(()=>({}));if(!d||!same(h.d,d)){h.d=d||null;effects.push(()=>{if(typeof h.c==='function')h.c();h.c=f()})}};
export const useLayoutEffect=useEffect;export const useDeferredValue=(v)=>v;export const useId=()=>hook(()=>'id'+Math.random());export const useTransition=()=>[false,(f)=>f()];export const startTransition=(f)=>f();
export const useSyncExternalStore=(sub,get)=>{const h=hook(()=>({}));if(!h.s){h.s=sub(()=>{state.dirty=true})}return get()};
export const createContext=(d)=>{const c={d,Provider:null};c.Provider=({value,children})=>children;return c};export const useContext=(c)=>c.d;
export const memo=(c)=>c;export const forwardRef=(c)=>(p)=>c(p,p.ref||null);
export const lazy=(l)=>{const o={lazy:l};return o};
export const createElement=(t,p,...c)=>{if(t===undefined)throw new Error('undefined component');const q={...(p||{})};if(c.length)q.children=c.length===1?c[0]:c;return {t,p:q,k:q.key}};
export class Component{constructor(p){this.props=p;this.state={}}setState(s){this.state={...this.state,...(typeof s==='function'?s(this.state):s)};state.dirty=true}}
export const Fragment=Frag,Suspense=Susp,StrictMode=Frag;
const dangerous=(p)=>{const s=p.style;if(s)for(const [k,v] of Object.entries(s))if(typeof v==='number'&&Number.isNaN(v))state.errs.push('NaN style '+k)};
function rend(e,path,seen){
  if(e==null||typeof e==='boolean')return [];
  if(Array.isArray(e))return e.flatMap((x,i)=>rend(x,path+'/'+(x&&x.k!=null?'k'+x.k:i),seen));
  if(typeof e==='string'||typeof e==='number')return [String(e)];
  if(typeof e!=='object'||!('t' in e)){state.errs.push('bad child '+JSON.stringify(e).slice(0,100)+' @'+path);return []}
  const {t,p}=e;
  if(t===Frag||t===Susp)return rend(p.children,path+'/f',seen);
  if(t.lazy){if(!t.c){if(!t.pend){t.pend=1;t.lazy().then(m=>{t.c=m.default;state.dirty=true}).catch(x=>state.errs.push('lazy '+x.message))}return []}return rend({t:t.c,p},path,seen)}
  if(typeof t==='function'){
    const key=path+':'+(t.name||'?');seen.add(key);let inst=store.get(key);
    if(!inst){inst={hooks:[]};store.set(key,inst)}
    if(t.prototype instanceof Component){if(!inst.c)inst.c=new t(p);inst.c.props=p;return rend(inst.c.render(),key,seen)}
    const pc=cur,pi=idx;cur=inst;idx=0;let out;try{out=t(p)}finally{cur=pc;idx=pi}
    return rend(out,key,seen)
  }
  dangerous(p);
  const n={tag:t,p,ch:rend(p.children,path+'/'+t,seen)};if(p.ref&&typeof p.ref==='object'&&!p.ref.current)p.ref.current={scrollIntoView(){},focus(){},getBoundingClientRect:()=>({top:0,left:0,width:390,height:50}),querySelector:()=>null,querySelectorAll:()=>[],style:{},addEventListener(){},removeEventListener(){}};
  return [n];
}
export async function mount(el){let tree;const go=async()=>{for(let i=0;i<60;i++){state.dirty=false;const seen=new Set();tree=rend(el,'',seen);for(const k of [...store.keys()])if(!seen.has(k))store.delete(k);const ef=effects;effects=[];ef.forEach(f=>f());await new Promise(r=>setTimeout(r,i<3?120:10));if(!state.dirty)return tree}return tree};await go();return {go,get tree(){return tree}}}
export const text=(n)=>typeof n==='string'?n:Array.isArray(n)?n.map(text).join(''):text(n.ch);
export const all=(n,f,o=[])=>{if(Array.isArray(n))n.forEach(x=>all(x,f,o));else if(typeof n==='object'){if(f(n))o.push(n);all(n.ch,f,o)}return o};
const R={useState,useReducer,useRef,useMemo,useCallback,useEffect,useLayoutEffect,useDeferredValue,useId,useTransition,startTransition,useSyncExternalStore,createContext,useContext,memo,forwardRef,lazy,createElement,Component,Fragment:Frag,Suspense:Susp,StrictMode:Frag};export default R;
