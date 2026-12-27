// くり返せる手順を、教えずに自分で探す：node tools/selfplay/hunt.mjs <盤面.json> <番号> [秒] [覚え.json]
// 盤面＝[{ rows, odeck, opp, me（src/headless/stage.js の put の形）か q }]。見つけたら1行の JSON（src/cpuSeq.js の手順の形）を出す。人が書いた手順は使わない。
// 1枚使うごとに枝を広げ、「札と選択ごとに、そのあと何が増えたか」を覚えて、得が見込める枝から先に試す。得＝使えるマナ＋カードの枚数。
import fs from "node:fs";
import { explore } from "./hunt-lib.mjs";
const [file, pi = 0, sec = 60, mem] = process.argv.slice(2), pos = JSON.parse(fs.readFileSync(file, "utf8"))[+pi];
const T0 = Date.now(), under = (b) => (b.split("|")[1] ? b.split("|")[1].split(",").length : 0), nm = (x) => x.bt.map((y) => y.split("|")[0]);
const phi = (f) => f.free + 0.5 * (f.mana.length + f.hand.length) + 0.4 * f.bt.reduce((a, b) => a + under(b), 0);
const sup = (a, b) => { const m = {}; a.forEach((v) => (m[v] = (m[v] || 0) + 1)); return b.every((v) => m[v]-- > 0); };
const ge = (a, b) => a.free >= b.free && sup(a.mana, b.mana) && sup(a.hand, b.hand) && sup(nm(a), nm(b)); // a は b に負けない盤面
// 覚え：札・選択 → [回数, 得の合計]
const M = new Map(), M1 = new Map(), PM = new Map(), all = [], dupN = new Map();
if (mem && fs.existsSync(mem)) for (const [k, [n, x]] of Object.entries(JSON.parse(fs.readFileSync(mem, "utf8")))) { const c = Math.min(1, 6 / n); PM.set(k, [n * c, x * c]); }
PM.forEach((v, k) => M.set(k, v));
const st = (k) => M.get(k) || [0, 0], add = (m, k, d) => { const a = m.get(k) || [0, 0]; m.set(k, [a[0] + 1, a[1] + d]); }, learn = (k, d) => (add(M, k, d), add(M1, k, d));
const est = (k) => { const [n, x] = st(k); return x / (n + 1) + 1.2 / Math.sqrt(n + 1); }, dup = (k) => { const a = dupN.get(k); return a ? a[1] / (a[0] + 1) : 0; };
function relearn() { // 先の枝でいちばん増えた所までさかのぼって、得を付け直す
  M.clear(); PM.forEach((v, k) => M.set(k, v)); M1.clear();
  for (const x of all) x.best = phi(x.feat);
  for (let i = all.length - 1; i >= 0; i--) { const x = all[i]; if (x.up && x.up.step) x.up.best = Math.max(x.up.best, x.best - 0.15); }
  const gain = (x) => Math.max(-2, Math.min(3, x.best - phi(x.up.feat)));
  for (const x of all) learn(x.step.t, gain(x));
  for (const x of all) { const [n, s] = st(x.step.t), g = gain(x) - s / n; x.fs.forEach((f) => learn(`${x.step.t}|${f}`, g)); }
}
const pri = (x) => (x.ch ? 1e7 : 0) + (x.vf ? 1e6 : 0) + phi(x.node.feat) + 0.25 * x.node.u + est(x.t) + (x.alt ? est(`${x.t}|${x.alt}`) - est(`${x.t}|${x.def}`) * 0.5 - 1.5 * dup(`${x.t}|${x.alt}`) : 0) - 0.3 * x.d;
const Q = [], take = () => { let b = -1, bp = -1e9; for (let i = 0; i < Q.length; i++) { const p = pri(Q[i]); if (p > bp) (bp = p), (b = i); } return b < 0 ? null : Q.splice(b, 1)[0]; };
const seen = new Set(), tried = new Set();
let n = 0, found = null;
const out = await explore(pos, {
  root: -1, wall: +sec + 20, flags: { cost: 1, swap: 1, first: 1, fxsel: 1, decl: 1, guide: 1, bdisc: 1 },
  want: () => (found || Date.now() - T0 > sec * 1000 ? null : take()),
  got: (job, x) => {
    n++;
    if (x.bad) return;
    if (x.charge) return void x.charge.forEach((t, c) => Q.push({ node: { feat: x.feat, snap: x.snap, u: 0, toks: [] }, t: "c:" + t, c, f: [], d: 0, ch: 1 }));
    const p = job && !job.ch && job.node, vf = job && job.vf;
    const nd = { feat: x.feat, toks: x.toks, snap: x.snap, u: p ? p.u + 1 : 0, up: p, step: p && { t: job.t, toks: x.fs.map((f) => f[2][f[1]]) } };
    if (p) { nd.fs = x.fs.map((f) => f[0] + f[2][f[1]]); all.push(nd); if (all.length % 25 === 0) relearn(); }
    if (vf) { // 見つけた並びが、本当にもう3周できるか
      const i = vf.i + 1;
      if (i % vf.cyc.length === 0) {
        if (!ge(nd.feat, vf.base)) return;
        if (i / vf.cyc.length >= 3) {
          const fr = []; let q = nd;
          for (; q.up; q = q.up) fr.push(q.feat.free);
          const tk = [...vf.pre, ...vf.cyc].flatMap((c) => c.toks).join("|");
          return void (found = { d: pos.name || "", bt: nm(q.feat).filter((b) => tk.includes(b)), free: Math.max(1, q.feat.free - Math.min(q.feat.free, ...fr.slice(vf.cyc.length * 2))), pre: vf.pre, cyc: vf.cyc });
        }
        vf.base = nd.feat;
      }
      const c = vf.cyc[i % vf.cyc.length];
      return void Q.push({ node: nd, t: c.t, ft: c.toks, f: [], d: 0, vf: { ...vf, i } });
    }
    const path = [];
    for (let q = nd; q && q.step; q = q.up) path.unshift(q.step);
    for (let q = p, i = 1; q; q = q.up, i++) if (i >= 2 && ge(nd.feat, q.feat) && phi(nd.feat) > phi(q.feat)) {
      const cyc = path.slice(q.u), k = cyc.map((c) => c.t + c.toks).sort().join();
      if (!tried.has(k)) tried.add(k), Q.push({ node: nd, t: cyc[0].t, ft: cyc[0].toks, f: [], d: 0, vf: { i: 0, cyc, pre: path.slice(0, q.u), base: nd.feat } });
      break;
    }
    if (p) x.fs.forEach((f, i) => { if (i >= job.f.length) for (let j = 1; j < f[2].length; j++) Q.push({ node: p, t: job.t, alt: f[0] + f[2][j], def: f[0] + f[2][f[1]], f: [...x.fs.slice(0, i).map((y) => y[1]), j], d: job.d + 1 }); });
    const k = [nd.feat.free, nd.feat.mana.join(), nd.feat.hand.join(), nd.feat.bt.join(), nd.feat.deck].join("/");
    if (job && job.alt) { const q = `${job.t}|${job.alt}`, a = dupN.get(q) || [0, 0]; dupN.set(q, [a[0] + 1, a[1] + (seen.has(k) ? 1 : 0)]); }
    if (seen.has(k)) return;
    seen.add(k);
    nd.toks.forEach((t) => t !== "-" && Q.push({ node: nd, t, f: [], d: 0 }));
  },
});
if (mem) { relearn(); const o = fs.existsSync(mem) ? JSON.parse(fs.readFileSync(mem, "utf8")) : {}; M1.forEach(([a, b], k) => { const c = o[k] || [0, 0]; o[k] = [c[0] + a, c[1] + b]; }); fs.writeFileSync(mem, JSON.stringify(o)); }
console.error(`${found ? "見つけた" : "なし"}（${out}）${n}回 ${Math.round((Date.now() - T0) / 1000)}秒 形${seen.size}`);
if (found) console.log(JSON.stringify(found));
process.exit(0);
