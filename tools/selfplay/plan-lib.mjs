// CPUが自分でデッキの方針に気づく練習（src/cpuPlanDraft.js）。自動の自己対戦（run.mjs）と、手で回す plan-learn.mjs の両方が使う。途中でやめても st から続けられる
// ①.5 aim：狙い（まとまった形）を、同じ配りの勝ち抜きで1つに（どれも「なし」に勝てなければ、狙いなし）
// ①look：ふつうに打つ。負けた試合は分かれ目に戻って別の手を試す（tp-one.mjs） ②try：案の束をくじで組み合わせて打つ ③check：形を決め、別の配りで「あり」「なし」の組 → good / none
// 相手は、環境の割合 × 負けの多さで選ぶ（③だけは全部の相手を順番に）
import { pool, tier } from "./joseki-lib.mjs";
import { lookup } from "../cpu-rl/common.mjs";
import { rng } from "../../src/headless/rng.js";
import { foeTraits } from "../../src/cpuMeta.js";
import { gauss } from "../../src/cpuJosekiLearn.js";
import * as D from "../../src/cpuPlanDraft.js";
export const LOOK_G = 160, TRY_G = 600, CHECK_G = 400, SURE_G = 400, RACE = [[96, 5], [200, 2], [360, 1]]; // RACE：[何組目まで, 残す数]
// 12-29：組数を増やした。勝ち負けの差は1組で ±0.59 ぶれるので、48組の勝ち抜き＋320組の確かめでは、本当に勝ちが6%増える案でも46%しか見つけられなかった（くじで見積もり）。今の形は74%（1デッキの戦数は約1.6倍）
// 確かめの線：[合格の z, 続ける z]。1回目は CHECK_G 組、その後 SURE_G 組ずつ（合計1,600組まで）。何度も見る分、はじめの線ほど高い
export const LINES = [[2.6, 0.3], [2.45, 0.8], [2.35, 1.2], [2.3, 9]], lineOf = (x, k) => { const z = x.se ? x.m / x.se : 0, [ok, go] = LINES[Math.min(k, LINES.length - 1)]; return z > ok ? "good" : z > go ? "sure" : "none"; };
export const FOE_RACE = [[60, 5], [140, 2], [240, 1]], FOE_CHECK = 300; // 相手1つだけの練習：[何組目まで, 残す数]・確かめの組
export const blankPlan = (dn, seed) => ({ dn, seed, ph: "look", base: [], tps: [], tries: [], pairs: [] });
const wc = (d) => ({ ...d, cards: d.cards.map((x) => ({ ...x, c: lookup(x.n) })) }), slim = (d) => ({ name: d.name, cards: d.cards.map(({ n, q }) => ({ n, q })) });
// 練習の質：同じ相手との試合どうしで、使ったカードが重なっていた割合の平均（0〜1）。高いほど、同じような試合のくり返し
export function sameness(base) {
  let s = 0, n = 0;
  for (let i = 0; i < base.length; i++) for (let j = i + 1; j < base.length; j++) { const a = base[i], b = base[j]; if (a.f !== b.f || !a.o.length || !b.o.length) continue; const c = a.o.filter((x) => b.o.some((y) => y[0] === x[0])).length; n++; s += c / (a.o.length + b.o.length - c); }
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
  const recs = () => {
    const G = [...st.base, ...st.tries].filter((g) => g.o), by = {}, mean = G.reduce((s, g) => s + g.w, 0) / G.length;
    G.forEach((g) => { const b = (by[g.f + g.first] = by[g.f + g.first] || [0, 0]); b[0] += g.w; b[1]++; });
    return G.map((g) => { const b = by[g.f + g.first], o = g.o.map(([i, t]) => [names[i], t]); return { won: g.w, res: g.w - (b[0] + mean * 3) / (b[1] + 3), used: o.map((x) => x[0]), o }; });
  };
  const makeB = () => D.draft(me.cards, foes.map((f) => wc(f.d)), recs(), st.tps);
  const foeOf = () => {
    const w = foes.map((f) => { const l = [...st.base, ...st.tries].filter((g) => g.f === f.name), x = l.reduce((s, g) => s + g.w, 0); return Math.sqrt(Math.max(1, f.rate)) * (0.35 + (l.length - x + 2) / (l.length + 4)); });
    let v = r0() * w.reduce((s, x) => s + x, 0);
    return foes[Math.max(0, w.findIndex((x) => (v -= x) < 0))];
  };
  const job = (seed, f, first, c, x = {}) => ({ id: `${seed}${x.arm || ""}`, seed, first: first ? "a" : "b", a: slim(me), b: slim(f.d), look: true, rec: !!x.rec, tp: o.tp !== false, flags, tier: T, jo: (c && c.length) || x.vs ? { a: { id: "t", dn: me.name, d: names, c: c || [], vs: x.vs ? [{ dn: f.name, d: f.d.cards.map((y) => y.n), c: x.vs }] : [] } } : {}, x: { ...x, f, first } });
  const run = async (total, done, mk, on, one) => {
    let n = done, k = 0;
    const q = [];
    await pool({ jobs, end, one, next: () => { if (q.length) return q.shift(); if (n >= total) return null; const J = mk(n++); if (Array.isArray(J)) return q.push(...J.slice(1)), J[0]; return J; }, on: (m, J) => { st.games = (st.games || 0) + 1; if (m.win == null) return; on(m, J, m.win === "a" ? 1 : 0); if (++k % 20 === 0) save(); } });
    save();
  };
  const left = () => Date.now() < end;
  // いつもの方針の答えが出たら、いちばん負けている相手1つだけの練習へ（st.main：いつもの方針の答え）
  const toFoe = () => { if (o.foe === 0) return; st.main = st.ph; st.ph = "foe"; };
  if (st.ph === "look") {
    await run(nL, st.base.length, (i) => job(st.seed + (st.sn = (st.sn || 0) + 1), foeOf(), i % 2 === 0, null, { rec: 1 }), (m, J, w) => {
      (m.tp || []).forEach((x) => st.tps.push({ f: J.x.f.name, ...x }));
      st.base.push({ f: J.x.f.name, first: J.x.first ? 1 : 0, w, o: usedOf(m) });
    }, "tp-one.mjs");
    if (st.base.length < nL * 0.95 && !left()) return st;
    st.B = [...(st.B || []), ...makeB().filter((b) => !(st.B || []).some((x) => x.id === b.id))];
    st.same = Math.round(sameness(st.base) * 100);
    st.ph = "aim";
    save();
    say(`【${me.name}】ふつう ${st.base.reduce((s, g) => s + g.w, 0)}/${st.base.length}・試合どうしの重なり ${st.same}%・案 ${st.B.length}束：${st.B.map((b) => b.id).join("、")}`);
  }
  // 狙いの勝ち抜き：同じ配りで「なし」と全部の狙いを打ち、回ごとに勝ちの多い方だけ残す。相手は順番に全部
  if (st.ph === "aim") {
    if (!st.A) (st.A = D.aims(me.cards, foes.map((f) => wc(f.d)), recs())), (st.race = { live: st.A.map((_, i) => i), r: 0, w: {} }), say(`狙いの候補：${st.A.map((x) => x.id).join("、")}`);
    const R = st.race, plan = o.race ?? RACE;
    while (R.r < plan.length) {
      const [to, keep] = plan[R.r], arms = [-1, ...R.live], todo = [];
      for (let i = 0; i < to; i++) for (const a of arms) if (!R.w[a] || R.w[a][i] == null) todo.push([i, a]);
      await run(todo.length, 0, (k) => { const [i, a] = todo[k], f = foes[i % foes.length]; return job(st.seed + 700000 + i, f, (i >> 3) % 2 === 0, a < 0 ? null : st.A[a].ps, { i, arm: a }); }, (m, J, w) => { (R.w[J.x.arm] = R.w[J.x.arm] || [])[J.x.i] = w; });
      if (!left() && todo.some(([i, a]) => !R.w[a] || R.w[a][i] == null)) return st;
      const g = (a) => { let s = 0, n = 0; for (let i = 0; i < to; i++) if (R.w[a] && R.w[a][i] != null && R.w[-1][i] != null) (s += R.w[a][i] - R.w[-1][i]), n++; return s / Math.max(1, n); };
      R.live = R.live.map((a) => [a, g(a)]).sort((x, y) => y[1] - x[1]).slice(0, keep).filter(([, v]) => v > 0 || R.r === 0).map(([a]) => a);
      R.r++;
      say(`狙い ${to}組：${R.live.map((a) => `${st.A[a].id} ${(g(a) * 100).toFixed(1)}%`).join("、") || "残らず"}`);
      save();
      if (!R.live.length) break;
    }
    st.aim = R.live.length ? st.A[R.live[0]] : null;
    st.B = makeB().filter((b) => D.join(st.aim ? st.aim.ps : [], b.ps).length > (st.aim ? st.aim.ps.length : 0));
    st.ph = "try";
    save();
  }
  const aimPs = () => (st.aim ? st.aim.ps : []);
  // ② 狙いに足す物（対面ごと・組・メタ）。くらべる相手は「狙いだけ」（1割強は何も足さずに打つ）
  if (st.ph === "try") {
    // 途中（3割・6割）で、増えた記録からもう一度案を作り、新しい束だけ足す
    for (const [k, part] of [0.3, 0.6, 1].entries()) {
      if (st.tries.length >= nT * part * 0.98 && part < 1 && (st.add || 0) > k) continue;
      const M = D.newModel(st.B, foes), to = Math.round(nT * part);
      if (!st.aim) st.base.filter((g) => !g.x).forEach((g) => D.addGame(M, st.B, foes, F(g.f), g.first, [], g.w));
      st.tries.forEach((g) => D.addGame(M, st.B, foes, F(g.f), g.first, g.on, g.w));
      await run(to, st.tries.length, () => { const f = foeOf(), on = r0() < 0.12 ? [] : D.pick(M, st.B, foes, f, r0, gs, 60); return job(st.seed + 100000 + (st.tn = (st.tn || 0) + 1), f, r0() < 0.5, D.join(aimPs(), on.flatMap((x) => st.B[x].ps)), { on, rec: 1 }); }, (m, J, w) => { const g = { f: J.x.f.name, first: J.x.first ? 1 : 0, w, on: J.x.on, o: usedOf(m) }; st.tries.push(g); D.addGame(M, st.B, foes, F(g.f), g.first, g.on, g.w); });
      if (st.tries.length < to * 0.95 && !left()) return st;
      if (part === 1) { st.res = D.decide(M, st.B, foes, { min: 0.02 }); break; }
      const more = makeB().filter((b) => !st.B.some((x) => x.id === b.id));
      st.B.push(...more.slice(0, 10));
      st.add = k + 1;
      save();
      say(`【${me.name}】${st.tries.length}戦で足した案：${more.map((b) => b.id).join("、") || "なし"}`);
    }
    if (st.tries.length < nT * 0.95 && !left()) return st;
    st.c = D.join(aimPs(), st.res.c);
    st.ph = st.c.length ? "check" : "none";
    if (st.ph === "none") toFoe();
    save();
  }
  if (st.ph === "check") {
    const half = new Map();
    // 「なし」「狙いだけ」「狙い＋足した物」を同じ配りで（足した物がない時は2つ）
    const three = st.aim && st.res.c.length > 0, arms = three ? "bxa" : "ba", K = arms.length;
    await run(nC, st.pairs.length, () => { const i = (st.pn = (st.pn || 0) + 1), f = foes[i % foes.length], s = st.seed + 500000 + i, first = (i >> 3) % 2 === 0; return [...arms].map((arm) => job(s, f, first, arm === "a" ? st.c : arm === "x" ? aimPs() : null, { arm, i })); }, (m, J, v) => {
      if (J.x.arm === "a") { const c = ((m.hit || {}).a || {}).o || 0, d = ((m.hit || {}).a || {}).on || 0; if (c || d) { const z = (st.chase = st.chase || { n: 0, l: 0, o: 0, on: 0 }); z.n++; z.l += 1 - v; z.o += c; z.on += d; } }
      const h = half.get(J.x.i) || {};
      h[J.x.arm] = v;
      half.set(J.x.i, h);
      if (Object.keys(h).length === K) half.delete(J.x.i), st.pairs.push({ f: J.x.f.name, ...h });
    });
    if (st.pairs.length < nC * 0.95 && !left()) return st;
    let x = pairStat(st.pairs);
    if (three) { // 足した物で悪くなったら、狙いだけにする
      const y = pairStat(st.pairs.map((p) => ({ ...p, a: p.x })));
      say(`狙いだけ ${y.b} → ${y.a}・足した形 ${x.b} → ${x.a}`);
      if (y.m >= x.m) (x = y), (st.c = aimPs()), (st.only = 1);
    }
    const ph = lineOf(x, 0), more = ph === "sure"; // どちらとも言えない：決めた形と「なし」だけで、もう一度別の配りで続ける
    Object.assign(st, { aw: x.a, an: x.n, bw: x.b, bn: x.n, ph });
    if (!more) toFoe();
    st.p1 = { n: x.n, m: x.m, se: x.se, a: x.a, b: x.b };
    save();
    say(`【${me.name}】${st.ph === "good" ? "勝ちが増えた" : st.ph === "sure" ? "増えていそう（続けて確かめる）" : "はっきりしない"}：${x.b} → ${x.a}（${x.n}組）${st.chase ? `・組を考えた試合 ${st.chase.n}（負け ${st.chase.l}）。組に向かった ${st.chase.o}回・ほかの手を選んだ ${st.chase.on}回` : ""}`);
  }
  if (st.ph === "sure") {
    const nS = o.sure ?? SURE_G;
    st.pairs2 = st.pairs2 || [];
    for (let k = 1; k < LINES.length; k++) {
    const half = new Map(), n2 = nS * k;
    await run(n2, st.pairs2.length, () => { const i = (st.qn = (st.qn || 0) + 1), f = foes[i % foes.length], s = st.seed + 800000 + i, first = (i >> 3) % 2 === 0; return ["b", "a"].map((arm) => job(s, f, first, arm === "a" ? st.c : null, { arm, i })); }, (m, J, v) => { const h = { ...half.get(J.x.i), [J.x.arm]: v }; half.set(J.x.i, h); if (h.a != null && h.b != null) half.delete(J.x.i), st.pairs2.push({ f: J.x.f.name, ...h }); });
    if (st.pairs2.length < n2 * 0.95 && !left()) return st;
    const x = pairStat(st.pairs2), y = st.p1, n = x.n + y.n, m = (x.m * x.n + y.m * y.n) / n, se = Math.sqrt((x.se * x.n) ** 2 + (y.se * y.n) ** 2) / n;
    const v = lineOf({ m, se }, k);
    Object.assign(st, { aw: (y.a ?? 0) + x.a, an: n, bw: (y.b ?? 0) + x.b, bn: n, ph: v === "sure" && k < LINES.length - 1 ? "sure" : x.m > 0 ? v : "none" });
    say(`続き ${x.b} → ${x.a}（${x.n}組）・合わせて ${st.bw} → ${st.aw}（${n}組 ${(m * 100).toFixed(1)}%±${(se * 196).toFixed(1)}）`);
    if (st.ph !== "sure") break;
    save();
    }
    if (st.ph === "sure") st.ph = "none";
    toFoe();
    save();
    say(`【${me.name}】${st.ph === "good" ? "勝ちが増えた" : "はっきりしない"}`);
  }
  // ④ 相手を1つに決めた練習：平均で選ぶと消える「この相手にだけ効く動き」を探す。同じ配りの勝ち抜き → 別の配りで確かめ
  if (st.ph === "foe") {
    const base = st.main === "good" ? st.c : [], done = st.vs || (st.vs = {}), G = [...st.base, ...st.tries, ...st.pairs.map((p) => ({ f: p.f, w: p.b }))];
    if (!st.fo) {
      const v = foes.filter((f) => !done[f.name] && (!o.foe || f.name.startsWith(o.foe))).map((f) => { const l = G.filter((g) => g.f === f.name), w = l.reduce((a, g) => a + g.w, 0); return { f, v: Math.sqrt(Math.max(1, f.rate)) * (l.length - w + 2) / (l.length + 4) }; }).sort((a, b) => b.v - a.v)[0];
      if (!v) return (st.ph = st.main), save(), st;
      const names1 = (g) => g.f === v.f.name, R = [...st.base, ...st.tries].filter((g) => g.o && names1(g)), m = R.reduce((a, g) => a + g.w, 0) / Math.max(1, R.length);
      st.fo = { f: v.f.name, A: D.foeDraft(me.cards, wc(v.f.d), R.map((g) => { const u = g.o.map(([i, t]) => [names[i], t]); return { won: g.w, res: g.w - m, used: u.map((x) => x[0]), o: u }; }), st.tps.filter(names1)), r: 0, w: {}, p: [] };
      st.fo.live = st.fo.A.map((_, i) => i);
      say(`【${me.name}】${v.f.name}だけの練習。案：${st.fo.A.map((x) => x.id).join("、")}`);
    }
    const R = st.fo, f = F(R.f), plan = o.foeRace ?? FOE_RACE, sd = st.seed + 850000 + foes.indexOf(f) * 1000;
    while (R.r < plan.length && R.live.length) {
      const [to, keep] = plan[R.r], arms = [-1, ...R.live], todo = [], has = (a, i) => R.w[a] && R.w[a][i] != null;
      for (let i = 0; i < to; i++) for (const a of arms) if (!has(a, i)) todo.push([i, a]);
      await run(todo.length, 0, (k) => { const [i, a] = todo[k]; return job(sd + i, f, i % 2 === 0, base, { i, arm: a, ...(a < 0 ? {} : { vs: R.A[a].ps }) }); }, (m, J, w) => { (R.w[J.x.arm] = R.w[J.x.arm] || [])[J.x.i] = w; });
      if (!left() && todo.some(([i, a]) => !has(a, i))) return st;
      const g = (a) => { let s = 0, n = 0; for (let i = 0; i < to; i++) if (has(a, i) && has(-1, i)) (s += R.w[a][i] - R.w[-1][i]), n++; return s / Math.max(1, n); };
      R.live = R.live.map((a) => [a, g(a)]).sort((x, y) => y[1] - x[1]).slice(0, keep).filter(([, v]) => v > 0).map(([a]) => a);
      R.r++;
      say(`${f.name}だけ ${to}組：${R.live.map((a) => `${R.A[a].id} ${(g(a) * 100).toFixed(1)}%`).join("、") || "残らず"}`);
      save();
    }
    // 確かめ：FOE_CHECK 組ずつ、3回まで。よさそうだがはっきりしない間だけ続ける（線は LINES。+6%の案を見つける割合は、くじの見積もりで19%→43%）
    const won = R.live[0], n1 = o.foeCheck ?? FOE_CHECK, at = (k) => { const x = pairStat(R.p); return x.n > 20 ? lineOf(x, k) : "none"; };
    let vd = "none";
    for (let n2 = n1; won != null && n2 <= n1 * 3; n2 += n1) {
      const half = new Map();
      await run(n2, R.p.length, () => { const i = (R.pn = (R.pn || 0) + 1), s = sd + 500 + i; return ["b", "a"].map((arm) => job(s, f, i % 2 === 0, base, { arm, i, ...(arm === "a" ? { vs: R.A[won].ps } : {}) })); }, (m, J, v) => { const h = { ...half.get(J.x.i), [J.x.arm]: v }; half.set(J.x.i, h); if (h.a != null && h.b != null) half.delete(J.x.i), R.p.push({ f: f.name, a: h.a, b: h.b }); });
      if (R.p.length < n2 * 0.95 && !left()) return st;
      vd = at(n2 / n1 - 1);
      if (vd !== "sure") break;
    }
    const x = pairStat(R.p), ok = won != null && vd === "good";
    done[f.name] = { ph: ok ? "good" : "none", c: ok ? R.A[won].ps : [], id: won != null ? R.A[won].id : "", aw: x.a, an: x.n, bw: x.b, bn: x.n };
    say(`【${me.name}】${f.name}だけの対処${won != null ? `「${R.A[won].id}」` : ""}：${won == null ? "残らず" : `${x.b} → ${x.a}（${x.n}組）${ok ? "勝ちが増えた" : "はっきりしない"}`}`);
    delete st.fo;
    st.ph = st.main;
    save();
  }
  return st;
}
// 自動で回す時：次に練習するデッキ。途中のデッキ → まだのデッキ（使用率の高い順。リストが4種類以上変わったデッキもやり直す）→ 前に差が出なかったデッキを、回数の少ない順に（4回まで。別の配りで）
const sigOf = (d) => d.cards.map((c) => c.n).sort(), same4 = (a, d) => { const b = sigOf(d); return a.filter((n) => !b.includes(n)).length < 4; };
export function nextPlan(all, decks) {
  const L = decks.slice().sort((a, b) => b.rate - a.rate), open = (s) => ["look", "aim", "try", "check", "sure", "foe"].includes(s.ph), mk = (d, r) => ({ me: d, st: { ...blankPlan(d.name, 3e8 + (L.indexOf(d) * 7 + r) * 1e6), cs: sigOf(d), r, ...(all[d.name] && all[d.name].vs ? { vs: all[d.name].vs } : {}) } });
  Object.keys(all).forEach((k) => { const d = L.find((x) => x.name === k); if (!d || !same4(all[k].cs || [], d)) delete all[k]; });
  const o = L.find((d) => all[d.name] && open(all[d.name]));
  if (o) return { me: o, st: all[o.name] };
  const n = L.find((d) => !all[d.name]);
  if (n) return mk(n, 0);
  const z = L.filter((d) => all[d.name].ph === "none" && (all[d.name].r || 0) < 3).sort((a, b) => (all[a.name].r || 0) - (all[b.name].r || 0))[0];
  return z ? mk(z, (all[z.name].r || 0) + 1) : null;
}
export const slimPlan = ({ dn, ph, c, aw = 0, an = 0, bw = 0, bn = 0, same = 0, cs, r = 0, vs }) => ({ dn, ph, c: c || [], aw, an, bw, bn, same, cs, r, ...(vs ? { vs } : {}) });
export const planGoods = (all) => Object.values(all || {}).flatMap((s) => [...(s.ph === "good" ? [["", s]] : []), ...Object.entries(s.vs || {}).filter(([, v]) => v.ph === "good")].map(([foe, { c, aw, an, bw, bn }]) => ({ dn: s.dn, foe, c, aw, an, bw, bn })));
