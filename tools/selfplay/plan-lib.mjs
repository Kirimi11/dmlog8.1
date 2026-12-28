// CPUが自分でデッキの方針に気づく練習（src/cpuPlanDraft.js）。自動の自己対戦（run.mjs）と、手で回す plan-learn.mjs の両方が使う。途中でやめても st から続けられる
// ①look：ふつうに打つ。負けた試合は分かれ目に戻って別の手を試す（tp-one.mjs） ②try：案の束をくじで組み合わせて打つ ③check：形を決め、別の配りで「あり」「なし」の組 → good / none
// 相手は、環境の割合 × 負けの多さで選ぶ（③だけは全部の相手を順番に）
import { pool, tier } from "./joseki-lib.mjs";
import { lookup } from "../cpu-rl/common.mjs";
import { rng } from "../../src/headless/rng.js";
import { foeTraits } from "../../src/cpuMeta.js";
import { gauss } from "../../src/cpuJosekiLearn.js";
import * as D from "../../src/cpuPlanDraft.js";
export const LOOK_G = 160, TRY_G = 1200, CHECK_G = 320;
export const blankPlan = (dn, seed) => ({ dn, seed, ph: "look", base: [], tps: [], tries: [], pairs: [] });
const wc = (d) => ({ ...d, cards: d.cards.map((x) => ({ ...x, c: lookup(x.n) })) }), slim = (d) => ({ name: d.name, cards: d.cards.map(({ n, q }) => ({ n, q })) });
// 練習の質：同じ相手との試合のうち、使ったカードがほとんど同じ（8割以上）だった組の割合。高いほど、同じような試合のくり返し
export function sameness(base) {
  let s = 0, n = 0;
  for (let i = 0; i < base.length; i++) for (let j = i + 1; j < base.length; j++) { const a = base[i], b = base[j]; if (a.f !== b.f || !a.o.length || !b.o.length) continue; const c = a.o.filter((x) => b.o.some((y) => y[0] === x[0])).length; n++; if (c / (a.o.length + b.o.length - c) >= 0.8) s++; }
  return n ? s / n : 0;
}
// 使ったカード（9ターン目まで・はじめて使った順）。[デッキの中の番号, ターン]
const usedIn = (names, dg) => { const u = new Map(); (dg || []).forEach((x) => { const i = x.k === "u" && x.t <= 9 ? names.indexOf(x.l[x.p]) : -1; if (i >= 0 && !u.has(i)) u.set(i, x.t); }); return [...u]; };
export const pairStat = (P) => { const n = P.length, d = P.map((x) => x.a - x.b), m = d.reduce((s, x) => s + x, 0) / Math.max(1, n), se = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, n - 1) / Math.max(1, n)); return { n, m, se, a: P.reduce((s, x) => s + x.a, 0), b: P.reduce((s, x) => s + x.b, 0) }; };
export async function learnPlan({ st, me: me0, decks, end = Infinity, jobs = 4, flags = {}, o = {}, say = () => {}, save = () => {} }) {
  const me = wc(me0), T = tier(), foes = decks.filter((d) => d.name !== me.name).map((d) => ({ name: d.name, rate: d.rate, tr: foeTraits(wc(d).cards), d })), names = me.cards.map((c) => c.n);
  const nL = o.look ?? LOOK_G, nT = o.n ?? TRY_G, nC = o.check ?? CHECK_G, r0 = rng(st.seed + st.base.length + st.tries.length + st.pairs.length), gs = gauss(r0), F = (n) => foes.find((f) => f.name === n);
  for (const k of ["base", "tps", "tries", "pairs"]) st[k] = st[k].filter((g) => F(g.f));
  const usedOf = (m) => usedIn(names, (m.dg || {}).a);
  // 試合の記録（相手＋先攻ごとの勝ちやすさを引いた物）→ 案の束
  const makeB = () => {
    const G = [...st.base, ...st.tries].filter((g) => g.o), by = {}, mean = G.reduce((s, g) => s + g.w, 0) / G.length;
    G.forEach((g) => { const b = (by[g.f + g.first] = by[g.f + g.first] || [0, 0]); b[0] += g.w; b[1]++; });
    return D.draft(me.cards, foes.map((f) => wc(f.d)), G.map((g) => { const b = by[g.f + g.first], o = g.o.map(([i, t]) => [names[i], t]); return { won: g.w, res: g.w - (b[0] + mean * 3) / (b[1] + 3), used: o.map((x) => x[0]), o }; }), st.tps);
  };
  const foeOf = () => {
    const w = foes.map((f) => { const l = [...st.base, ...st.tries].filter((g) => g.f === f.name), x = l.reduce((s, g) => s + g.w, 0); return Math.sqrt(Math.max(1, f.rate)) * (0.35 + (l.length - x + 2) / (l.length + 4)); });
    let v = r0() * w.reduce((s, x) => s + x, 0);
    return foes[Math.max(0, w.findIndex((x) => (v -= x) < 0))];
  };
  const job = (seed, f, first, c, x = {}) => ({ id: `${seed}${x.arm || ""}`, seed, first: first ? "a" : "b", a: slim(me), b: slim(f.d), look: true, rec: !!x.rec, tp: o.tp !== false, flags, tier: T, jo: c && c.length ? { a: { id: "t", dn: me.name, d: names, c, vs: [] } } : {}, x: { ...x, f, first } });
  const run = async (total, done, mk, on, one) => {
    let n = done, k = 0;
    const q = [];
    await pool({ jobs, end, one, next: () => { if (q.length) return q.shift(); if (n >= total) return null; const J = mk(n++); if (Array.isArray(J)) return q.push(...J.slice(1)), J[0]; return J; }, on: (m, J) => { if (m.win == null) return; on(m, J, m.win === "a" ? 1 : 0); if (++k % 20 === 0) save(); } });
    save();
  };
  const left = () => Date.now() < end;
  if (st.ph === "look") {
    await run(nL, st.base.length, (i) => job(st.seed + (st.sn = (st.sn || 0) + 1), foeOf(), i % 2 === 0, null, { rec: 1 }), (m, J, w) => {
      (m.tp || []).forEach((x) => st.tps.push({ f: J.x.f.name, ...x }));
      st.base.push({ f: J.x.f.name, first: J.x.first ? 1 : 0, w, o: usedOf(m) });
    }, "tp-one.mjs");
    if (st.base.length < nL * 0.95 && !left()) return st;
    st.B = [...(st.B || []), ...makeB().filter((b) => !(st.B || []).some((x) => x.id === b.id))];
    st.same = Math.round(sameness(st.base) * 100);
    st.ph = "try";
    save();
    say(`【${me.name}】ふつう ${st.base.reduce((s, g) => s + g.w, 0)}/${st.base.length}・似た試合の割合 ${st.same}%・案 ${st.B.length}束：${st.B.map((b) => b.id).join("、")}`);
  }
  if (st.ph === "try") {
    // 途中（3割・6割）で、増えた記録からもう一度案を作り、新しい束だけ足す
    for (const [k, part] of [0.3, 0.6, 1].entries()) {
      if (st.tries.length >= nT * part * 0.98 && part < 1 && (st.add || 0) > k) continue;
      const M = D.newModel(st.B, foes), to = Math.round(nT * part);
      st.base.forEach((g) => D.addGame(M, st.B, foes, F(g.f), g.first, [], g.w));
      st.tries.forEach((g) => D.addGame(M, st.B, foes, F(g.f), g.first, g.on, g.w));
      await run(to, st.tries.length, () => { const f = foeOf(), on = D.pick(M, st.B, foes, f, r0, gs, nL + 60); return job(st.seed + 100000 + (st.tn = (st.tn || 0) + 1), f, r0() < 0.5, on.flatMap((x) => st.B[x].ps), { on, rec: 1 }); }, (m, J, w) => { const g = { f: J.x.f.name, first: J.x.first ? 1 : 0, w, on: J.x.on, o: usedOf(m) }; st.tries.push(g); D.addGame(M, st.B, foes, F(g.f), g.first, g.on, g.w); });
      if (st.tries.length < to * 0.95 && !left()) return st;
      if (part === 1) { st.res = D.decide(M, st.B, foes); break; }
      const more = makeB().filter((b) => !st.B.some((x) => x.id === b.id));
      st.B.push(...more.slice(0, 10));
      st.add = k + 1;
      save();
      say(`【${me.name}】${st.tries.length}戦で足した案：${more.map((b) => b.id).join("、") || "なし"}`);
    }
    if (st.tries.length < nT * 0.95 && !left()) return st;
    st.c = st.res.c;
    st.ph = st.c.length ? "check" : "none";
    save();
  }
  if (st.ph === "check") {
    const half = new Map();
    await run(nC, st.pairs.length, (i) => { const f = foes[i % foes.length], s = st.seed + 500000 + (st.pn = (st.pn || 0) + 1), first = (i >> 3) % 2 === 0; return [job(s, f, first, st.c, { arm: "a", i }), job(s, f, first, null, { arm: "b", i })]; }, (m, J, v) => { const h = half.get(J.x.i); if (J.x.arm === "a") { const c = ((m.hit || {}).a || {}).o || 0, d = ((m.hit || {}).a || {}).on || 0; if (c || d) { const z = (st.chase = st.chase || { n: 0, l: 0, o: 0, on: 0 }); z.n++; z.l += 1 - v; z.o += c; z.on += d; } } if (h == null) return void half.set(J.x.i, v); half.delete(J.x.i); st.pairs.push({ f: J.x.f.name, a: J.x.arm === "a" ? v : h, b: J.x.arm === "a" ? h : v }); });
    if (st.pairs.length < nC * 0.95 && !left()) return st;
    const x = pairStat(st.pairs);
    Object.assign(st, { aw: x.a, an: x.n, bw: x.b, bn: x.n, chase: st.chase || null, ph: x.m > 1.96 * x.se ? "good" : "none" });
    save();
    say(`【${me.name}】${st.ph === "good" ? "勝ちが増えた" : "はっきりしない"}：${x.b} → ${x.a}（${x.n}組）${st.chase ? `・組を考えた試合 ${st.chase.n}（負け ${st.chase.l}）。組に向かった ${st.chase.o}回・ほかの手を選んだ ${st.chase.on}回` : ""}`);
  }
  return st;
}
// 自動で回す時：次に練習するデッキ。途中のデッキ → まだのデッキ（使用率の高い順。リストが4種類以上変わったデッキもやり直す）→ 前に差が出なかったデッキを、回数の少ない順に（4回まで。別の配りで）
const sigOf = (d) => d.cards.map((c) => c.n).sort(), same4 = (a, d) => { const b = sigOf(d); return a.filter((n) => !b.includes(n)).length < 4; };
export function nextPlan(all, decks) {
  const L = decks.slice().sort((a, b) => b.rate - a.rate), open = (s) => ["look", "try", "check"].includes(s.ph), mk = (d, r) => ({ me: d, st: { ...blankPlan(d.name, 3e8 + (L.indexOf(d) * 7 + r) * 1e6), cs: sigOf(d), r } });
  Object.keys(all).forEach((k) => { const d = L.find((x) => x.name === k); if (!d || !same4(all[k].cs || [], d)) delete all[k]; });
  const o = L.find((d) => all[d.name] && open(all[d.name]));
  if (o) return { me: o, st: all[o.name] };
  const n = L.find((d) => !all[d.name]);
  if (n) return mk(n, 0);
  const z = L.filter((d) => all[d.name].ph === "none" && (all[d.name].r || 0) < 3).sort((a, b) => (all[a.name].r || 0) - (all[b.name].r || 0))[0];
  return z ? mk(z, (all[z.name].r || 0) + 1) : null;
}
export const slimPlan = ({ dn, ph, c, aw = 0, an = 0, bw = 0, bn = 0, same = 0, cs, r = 0 }) => ({ dn, ph, c: c || [], aw, an, bw, bn, same, cs, r });
export const planGoods = (all) => Object.values(all || {}).filter((s) => s.ph === "good").map(({ dn, c, aw, an, bw, bn }) => ({ dn, foe: "", c, aw, an, bw, bn }));
