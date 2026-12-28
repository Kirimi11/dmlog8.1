// CPUが自分でデッキの方針に気づく（src/cpuPlanDraft.js）。先読みありで打つ。
//   node tools/selfplay/plan-learn.mjs デッキの頭 出力.json [--look 160] [--n 1600] [--check 320] [--seed 2000000] [--jobs 4] [--deck デッキ.json]
// ①ふつうに打つ（look）→ ②案の束を作り、くじで組み合わせて打つ（n）→ ③形を決め、別の配りで、あり・なしの組（check）。負けの多い相手ほど多く選ぶ
import fs from "node:fs";
import { pool, envOf, tier } from "./joseki-lib.mjs";
import { strong } from "./run.mjs";
import { lookup } from "../cpu-rl/common.mjs";
import { rng } from "../../src/headless/rng.js";
import { foeTraits } from "../../src/cpuMeta.js";
import { gauss } from "../../src/cpuJosekiLearn.js";
import { partText } from "../../src/cpuJoseki.js";
import * as D from "../../src/cpuPlanDraft.js";
const [head, out, ...a] = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : isNaN(+a[i + 1]) ? a[i + 1] : +a[i + 1]; };
const T = tier(), wc = (d) => ({ ...d, cards: d.cards.map((x) => ({ ...x, c: lookup(x.n) })) }), env = envOf(T).map(wc), file = opt("deck", ""), me = file ? wc(JSON.parse(fs.readFileSync(file, "utf8"))) : env.find((d) => d.name.startsWith(head));
const foes = env.filter((d) => d !== me).map((d) => ({ name: d.name, rate: d.rate, tr: foeTraits(d.cards), d })), flags = { ...strong(), moves: 1 }, slim = (d) => ({ name: d.name, cards: d.cards.map(({ n, q }) => ({ n, q })) });
let st = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : { deck: me.name, seed: opt("seed", 2000000), base: [], tries: [], pairs: [] };
st.tps = st.tps || [];
const save = () => fs.writeFileSync(out, JSON.stringify(st)), names = me.cards.map((c) => c.n);
const r0 = rng(st.seed + st.base.length + st.tries.length), gs = gauss(r0);
// 相手の選び方：環境の割合 × 負けの多さ
const lossW = () => foes.map((f) => { const l = [...st.base, ...st.tries].filter((g) => g.f === f.name), w = l.reduce((s, g) => s + g.w, 0); return Math.sqrt(Math.max(1, f.rate)) * (0.35 + (l.length - w + 2) / (l.length + 4)); });
const foeOf = () => { const w = lossW(); let v = r0() * w.reduce((s, x) => s + x, 0); return foes[Math.max(0, w.findIndex((x) => (v -= x) < 0))]; };
const job = (seed, f, first, c, x = {}) => ({ id: `${seed}${x.arm || ""}`, seed, first: first ? "a" : "b", a: slim(me), b: slim(f.d), look: true, rec: !!x.rec, flags, tier: T, jo: c && c.length ? { a: { id: "t", dn: me.name, d: names, c, vs: [] } } : {}, x: { ...x, f, first } });
async function run(total, done, mk, on, one) { let n = done, bad = 0; const q = []; await pool({ jobs: opt("jobs", 4), one, next: () => { if (q.length) return q.shift(); if (n >= total) return null; const J = mk(n++); if (Array.isArray(J)) { q.push(...J.slice(1)); return J[0]; } return J; }, on: (m, J) => { if (m.win == null) return void bad++; on(m, J); if ((st.base.length + st.tries.length + st.pairs.length) % 20 === 0) save(); } }); save(); return bad; }
const pct = (x) => (x * 100).toFixed(1);
// ①
await run(opt("look", 160), st.base.length, (i) => job(st.seed + i, foeOf(), i % 2 === 0, null, { rec: 1 }), (m, J) => { const u = new Set(); ((m.dg || {}).a || []).forEach((x) => { if (x.k === "u" && x.t <= 9 && x.l[x.p] && x.l[x.p] !== "-") u.add(x.l[x.p]); }); (m.tp || []).forEach((x) => st.tps.push({ f: J.x.f.name, ...x })); st.base.push({ f: J.x.f.name, first: J.x.first ? 1 : 0, w: m.win === "a" ? 1 : 0, u: [...u] }); }, opt("tp", 1) ? "tp-one.mjs" : undefined);
if (!st.B) { const by = {}; st.base.forEach((g) => { const b = (by[g.f + g.first] = by[g.f + g.first] || [0, 0]); b[0] += g.w; b[1]++; }); const mean = st.base.reduce((s, g) => s + g.w, 0) / st.base.length; st.B = D.draft(me.cards, foes.map((f) => f.d), st.base.map((g) => { const b = by[g.f + g.first]; return { won: g.w, res: g.w - (b[0] + mean * 3) / (b[1] + 3), used: g.u }; }), st.tps); save(); }
console.log(`ふつう ${st.base.reduce((s, g) => s + g.w, 0)}/${st.base.length}　案 ${st.B.length}束：${st.B.map((b) => b.id).join("、")}`);
// ②
const M = D.newModel(st.B, foes), F = (n) => foes.find((f) => f.name === n);
st.base.forEach((g) => D.addGame(M, st.B, foes, F(g.f), g.first, [], g.w)); st.tries.forEach((g) => D.addGame(M, st.B, foes, F(g.f), g.first, g.on, g.w));
await run(opt("n", 1600), st.tries.length, (i) => { const f = foeOf(), on = D.pick(M, st.B, foes, f, r0, gs); return job(st.seed + 100000 + i, f, r0() < 0.5, on.flatMap((k) => st.B[k].ps), { on }); }, (m, J) => { const g = { f: J.x.f.name, first: J.x.first ? 1 : 0, w: m.win === "a" ? 1 : 0, on: J.x.on }; st.tries.push(g); D.addGame(M, st.B, foes, F(g.f), g.first, g.on, g.w); });
const R = D.decide(M, st.B, foes); st.res = R; save();
R.all.slice(0, 12).forEach((x) => console.log(`${x.gain >= 0.012 ? "○" : "　"} ${pct(x.gain)}% ${x.w || "いつも"} ${x.id} ${JSON.stringify(x.by)}`)); console.log("決めた形：\n" + R.c.map(partText).join("\n"));
// ③ 別の配り・同じ配りの組。相手は順番に全部
if (R.c.length) {
  const half = new Map();
  await run(opt("check", 320), st.pairs.length, (i) => { const f = foes[i % foes.length], s = st.seed + 500000 + i, first = (i >> 3) % 2 === 0; return [job(s, f, first, R.c, { arm: "a", i }), job(s, f, first, null, { arm: "b", i })]; }, (m, J) => { const v = m.win === "a" ? 1 : 0, h = half.get(J.x.i); if (h == null) return void half.set(J.x.i, v); half.delete(J.x.i); st.pairs.push({ f: J.x.f.name, a: J.x.arm === "a" ? v : h, b: J.x.arm === "a" ? h : v }); });
  const P = st.pairs, d = P.map((x) => x.a - x.b), n = d.length, me0 = d.reduce((s, x) => s + x, 0) / n, se = Math.sqrt(d.reduce((s, x) => s + (x - me0) ** 2, 0) / (n - 1) / n);
  console.log(`確かめ ${n}組：${P.reduce((s, x) => s + x.b, 0)} → ${P.reduce((s, x) => s + x.a, 0)}（${pct(me0)}%±${(se * 196).toFixed(1)}）`); foes.forEach((f) => { const l = P.filter((x) => x.f === f.name); console.log(` ${f.name} ${l.length}：${l.reduce((s, x) => s + x.b, 0)}→${l.reduce((s, x) => s + x.a, 0)}`); });
}
