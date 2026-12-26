// 画面の確認用：src の JSX を変換し、react・lucide-react・recharts を小さな代わりに差しかえる
import fs from 'node:fs';import {createRequire} from 'node:module';import {fileURLToPath,pathToFileURL} from 'node:url';
// 変換は、プロジェクトの esbuild（なければ typescript）を使う
const ROOT=new URL('../../',import.meta.url).href,S=fileURLToPath(ROOT+'src/'),RX=new URL('./react.mjs',import.meta.url).href;
let conv=null;for(const b of [ROOT,'file:///opt/node-tools/','file:///opt/node22/lib/']){if(conv)break;const q=createRequire(b);try{const e=q('esbuild');conv=(t)=>e.transformSync(t,{loader:'jsx',jsx:'transform',format:'esm',target:'es2022'}).code}catch{try{const t=q('typescript');conv=(x)=>t.transpileModule(x,{compilerOptions:{jsx:t.JsxEmit.React,target:'ES2022',module:'ESNext'}}).outputText}catch{/* 次へ */}}}

const names=new Set();for(const f of fs.readdirSync(S,{recursive:true}))if(/\.jsx?$/.test(f)){for(const m of fs.readFileSync(S+f,'utf8').matchAll(/import \{([^}]*)\} from "lucide-react"/g))m[1].split(',').map(x=>x.trim().split(' as ')[0]).filter(Boolean).forEach(x=>names.add(x))}
export async function resolve(s,c,n){if(s==='react')return{url:RX,shortCircuit:true};if(s==='lucide-react')return{url:'virt:lucide',shortCircuit:true};if(s==='recharts')return{url:'virt:recharts',shortCircuit:true};if(s.startsWith('react-dom'))return{url:'virt:dom',shortCircuit:true};return n(s,c)}
export async function load(u,c,n){
 if(u==='virt:lucide')return{format:'module',shortCircuit:true,source:`import R from '${RX}';`+[...names].map(x=>`export const ${x}=(p)=>R.createElement('svg',{'data-i':'${x}',width:p.size,color:p.color,style:p.style});`).join('')};
 if(u==='virt:recharts')return{format:'module',shortCircuit:true,source:`import R from '${RX}';`+'ResponsiveContainer BarChart CartesianGrid XAxis YAxis Tooltip Bar Cell PieChart Pie Legend LineChart Line ReferenceLine LabelList AreaChart Area ComposedChart'.split(' ').map(x=>`export const ${x}=(p)=>R.createElement('div',{'data-c':'${x}'},Array.isArray(p.children)||(p.children&&typeof p.children==='object')?p.children:null);`).join('')};
 if(u==='virt:dom')return{format:'module',shortCircuit:true,source:'export default {createRoot(){return{render(){}}}};export const createPortal=(x)=>x;export const createRoot=()=>({render(){},unmount(){}});'};
 if(u.startsWith(ROOT+'src/')){let t=fs.readFileSync(fileURLToPath(u),'utf8');if(u.endsWith('.jsx'))t=conv(t);t=t.replace(/import\.meta\.env/g,'({BASE_URL:"/",PROD:false,DEV:true})');return{format:'module',shortCircuit:true,source:t}}
 return n(u,c)}
