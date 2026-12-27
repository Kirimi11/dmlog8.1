// 自己対戦の振り返り（2026-12-27 ユーザー「一戦ごとに対戦を振り返って修正できるところを自己修正して改善した手で試合をするというのを繰り返す」）。
// 1戦ごと：①両方の席の判断（SoloPlay の __dmlogRv）から、試す場面をいくつか選ぶ（pickScenes）②その場面から、選んだ手と別の手を、同じ配りで最後まで打ち直す（打つのは呼ぶ側。cpuSelfBg.js＝アプリ・tools/selfplay/review.mjs＝画面なし）
//   ③結果は「デッキ・ターン・元の手→別の手」の組（仮説）ごとに、何試合分もためる（addPairs）。1つの場面の数回では運と区別できなかった（1つの判断の差は平均2%ほど。2026-12-27 に数えた）
//   ④ためた結果で良いと見える手を「直し」（cpuFix.js）にして次の試合から使い、入れた後も確かめ続け、悪く見えたら外す（syncFixes）⑤使った試合ではっきり負け越した直しも外す（afterGame）
// 直しをためたCPUが、始める前のCPUに勝ち越したら（逐次検定）、直しを止めて数え直し（確かめ）、もう一度勝ち越したら「改善の提案」に出す。普段のCPUには自動で入れない。
// 本人のデッキの直しは端末の中だけ。画面なしの方は環境デッキ（だれでも見られるリスト）だけ
import { fixText, fixMini, fitDeck } from "./cpuFix.js";
import { verdict } from "./cpuSelfReal.js";

export const REV_KEY = "dmlog_cpu_selfrev";
export const blankRev = () => ({ v: 2, n: 0, fixes: [], pool: {}, dk: {}, log: [], run: { w: 0, l: 0, n: 0 }, chk: null, out: 0 }) // pool：仮説ごとの結果・dk：デッキごとの { n:[カード名], g:出た試合の数 };
export function loadRev() {
  try {
    const j = JSON.parse(localStorage.getItem(REV_KEY) || "null");
    return j && j.v === 2 ? { ...blankRev(), ...j } : blankRev();
  } catch {
    return blankRev();
  }
}
export function saveRev(s) {
  try {
    localStorage.setItem(REV_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
  return s;
}
const names = (cards) => [...new Set((cards || []).map((c) => c.n))];
// 仮説の印（短い数字）
export const hypKey = (deck, h) => { let v = 2166136261; for (const c of [deck, h.k, h.who || "", h.over, h.to, h.t].join("|")) v = Math.imul(v ^ c.charCodeAt(0), 16777619); return (v >>> 0).toString(36); };
// 記録1つ → 試せる仮説 [{ h, o（元の手の番号）, j（別の手の番号） }]。直しを使った所では、その直しと元の手（入れた後も確かめ続ける）
export function hypsOf(x) {
  if (!x || x.open || !x.toks || x.toks.length < 2 || !(x.pick >= 0)) return [];
  const mk = (o, j) => ({ o, j, h: { k: x.k, who: x.who || "", over: x.toks[o], to: x.toks[j], t: x.t } });
  if (x.fix) return x.toks.indexOf(x.over) >= 0 ? [mk(x.toks.indexOf(x.over), x.pick)] : [];
  return x.toks.map((t, j) => (t !== x.toks[x.pick] && x.toks.indexOf(t) === j && (!x.pv || x.pv[j] >= x.pv[x.pick]) ? mk(x.pick, j) : null)).filter(Boolean);
}
// 打ち直しは2通り：①3ターン先（相手の番と次の自分の番の後）で止めて、形勢（realValue.js）で比べる（速くて、運のばらつきが小さい）②最後まで打って勝ち負けで比べる（入れた直しを確かめる時）
export const LOOK = 3;
// 1組の差のばらつきは②0.24・①0.035（①は形勢の見方のくせが3%あると見て、何組打ってもそれより細かくは信じない）→ [平均, 確かさ]
const V = 0.24, V1 = 0.035, B1 = 0.03 ** 2;
const seenOf = (e) => { const q = e.k1 ? 1 / (V1 / e.k1 + B1) : 0, p = (e.m || 0) / V + q; return p ? [(((e.up || 0) - (e.dn || 0)) / V + (e.k1 ? (q * e.s1) / e.k1 : 0)) / p, p] : [0, 0]; };
const tries = (e) => (e.m || 0) + (e.k1 || 0);
// 平均は手の種類ごとに、これまでの結果から数えなおす（「使える物を使わない」は、ほかの手より悪い事が多い など）
const cls = (e) => e.k + (e.to === "-" ? "-" : "") + (e.over === "-" ? "+" : "");
function priors(st) {
  const g = {};
  Object.values(st.pool).forEach((e) => { const x = (g[cls(e)] = g[cls(e)] || [0, 0]); x[0] += e.up - e.dn + (e.s1 || 0); x[1] += tries(e); });
  return (e) => { const [d, m] = g[cls(e)] || [0, 0]; return Math.min(0, (d - 0.04 * 60) / (m + 60)); };
}
// 仮説ごとの見込み（平均と、まだ分からない分）。同じデッキ・同じ種類の判断では、同じカードの結果を、ほかの組・ほかのターンにも少し生かす
// （「甲より乙が良い」が分かれば「甲より丙」「丁より乙」の見当もつく。2026-12-27：1つを隠して当てる試しで、生かさない時は相関0、生かすと0.3）
const S0 = 0.0004, S1 = 0.0018, S2 = 0.0009; // その組だけの分・カードの分・カードとターンの分
const cov = (a, b) => { const c = S1 + (a.t === b.t ? S2 : 0); return (a === b ? S0 : 0) + c * ((a.to === b.to) + (a.over === b.over) - (a.to === b.over) - (a.over === b.to)); };
export function views(st, decks = null) {
  const m0 = priors(st), gs = new Map(), out = new Map();
  for (const [key, e] of Object.entries(st.pool)) if (!decks || decks.includes(e.d)) { const g = `${e.d}|${e.k}|${e.who || ""}`; if (!gs.has(g)) gs.set(g, []); gs.get(g).push([key, e]); }
  for (const l of gs.values()) {
    const ob = l.map(([, e]) => [e, ...seenOf(e)]).filter((x) => x[2]), n = ob.length, L = ob.map(() => new Float64Array(n)), y = new Float64Array(n);
    const low = (v) => { for (let i = 0; i < n; i++) { let x = v[i]; for (let k = 0; k < i; k++) x -= L[i][k] * v[k]; v[i] = x / L[i][i]; } return v; };
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let x = cov(ob[i][0], ob[j][0]) + (i === j ? 1 / ob[i][2] : 0); for (let k = 0; k < j; k++) x -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(x, 1e-9)) : x / L[j][j]; }
    ob.forEach(([e, m], i) => (y[i] = m - m0(e)));
    low(y);
    for (const [key, e] of l) {
      const v = low(Float64Array.from(ob, (x) => cov(e, x[0]))), a = v.reduce((q, x, i) => q + x * y[i], 0), b = v.reduce((q, x) => q + x * x, 0);
      out.set(key, { mean: m0(e) + a, sd: Math.sqrt(Math.max(1e-6, cov(e, e) - b)) });
    }
  }
  return out;
}
export const goodHyp = (e, a) => !e.x && tries(e) >= 6 && a.mean > a.sd / 2;
const POOL_MAX = 1000;
// 1試合に出た仮説を数える。recs：その席の記録
export function noteGame(st, recs, deck, ns) {
  const D = (st.dk[deck] = st.dk[deck] || { n: ns, g: 0 }), got = new Set();
  D.n = ns; D.g++;
  (recs || []).forEach((x) => hypsOf(x).forEach(({ h }) => {
    const key = hypKey(deck, h);
    if (got.has(key)) return;
    got.add(key);
    (st.pool[key] = st.pool[key] || { d: deck, k: h.k, ...(h.who ? { who: h.who } : {}), over: h.over, to: h.to, t: h.t, up: 0, dn: 0, m: 0, c: 0 }).c++;
  }));
  const l = Object.entries(st.pool), fx = new Set(st.fixes.map((f) => f.id.slice(1))), worth = ([k, e]) => (fx.has(k) || e.x ? 9 : Math.min(1, e.c / Math.max(5, (st.dk[e.d] || {}).g || 1)) + tries(e) / 200); // よく出る組・よく試した組から残す
  if (l.length > POOL_MAX * 1.2) st.pool = Object.fromEntries(l.sort((a, b) => worth(b) - worth(a)).slice(0, POOL_MAX));
}
// めったに出ない組は試さない（学ぶ前に終わり、覚えても使う所がない）。10試合より多く見たデッキで、8試合に1回より少ない物
const rare = (c, g) => g >= 10 && c / g < 0.125;
// 試す場面を n 個選ぶ。sides：[{ deck, recs }]。良いかもしれない（見込み＋まだ分からない分のくじ）× よく出る 仮説ほど先。→ [{ side, x, o, j, key, h, full（最後まで打つか） }]
export function pickScenes(st, sides, n, rnd = Math.random) {
  const out = [], E = views(st, sides.map((s) => s.deck)), gs = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2831853 * rnd());
  sides.forEach(({ deck, recs }, side) => {
    const g = Math.max(1, (st.dk[deck] || {}).g || 1), got = new Set();
    (recs || []).map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).forEach(([, x]) => hypsOf(x).forEach(({ h, o, j }) => {
      const key = hypKey(deck, h), e = st.pool[key] || {};
      if (got.has(key) || e.x || rare(e.c || 1, g)) return;
      got.add(key);
      const a = E.get(key) || { mean: -0.04, sd: 0.07 }, v = a.mean + a.sd * gs();
      out.push({ side, x, o, j, key, h, full: !!x.fix, sc: v * Math.min(1, (e.c || 1) / g) * (x.fix ? 0.5 : 1) });
    }));
  });
  const used = new Set();
  return out.sort((a, b) => b.sc - a.sc).filter((s) => !used.has(s.x) && used.add(s.x)).slice(0, n);
}
// 打ち直しの結果を足す。ds：1組ごとの差。full＝勝ち負け（+1＝別の手だけ勝ち・-1＝元の手だけ勝ち・0＝同じ）、そうでなければ勝つ見込みの差
export function addPairs(st, key, ds, full = true) {
  const e = st.pool[key];
  if (!e) return null;
  if (!full) (e.s1 = Math.round(((e.s1 || 0) + ds.reduce((a, d) => a + d, 0)) * 1000) / 1000), (e.k1 = (e.k1 || 0) + ds.length);
  else ds.forEach((d) => { e.m++; if (d > 0) e.up++; else if (d < 0) e.dn++; });
  return e;
}
// 打ち直しだけで見た差の平均
const best1 = (e) => (tries(e) ? (e.up - e.dn + (e.s1 || 0)) / tries(e) : 0);
export const pairText = (e) => `${tries(e)}組で平均${best1(e) > 0 ? "+" : ""}${Math.round(best1(e) * 100)}%`;
// ためた結果から、今使う直しを作りなおす（確かめの間は中身を変えない）→ { add:[直し], drop:[直し] }
export function syncFixes(st, now = Date.now()) {
  if (st.chk) return { add: [], drop: [] };
  const old = new Map(st.fixes.map((f) => [f.id, f])), best = new Map(), E = views(st);
  for (const [key, e] of Object.entries(st.pool)) {
    const f0 = old.get("f" + key), a = E.get(key);
    if (!(st.dk[e.d] && (f0 ? !e.x && a.mean > 0 : goodHyp(e, a)))) continue;
    const s = [e.d, e.k, e.who || "", e.over, e.t].join("|"), b = best.get(s); // 同じ手の直しは、いちばん良い1つだけ
    if (!b || a.mean > b.mean) best.set(s, { key, e, mean: a.mean });
  }
  const list = [...best.values()].map(({ key, e }) => ({ w: 0, l: 0, at: now, ...(old.get("f" + key) || {}), id: "f" + key, n: tries(e), g: Math.round(best1(e) * 100), d: st.dk[e.d].n, dn1: e.d, k: e.k, ...(e.who ? { who: e.who } : {}), over: e.over, to: e.to, t: e.t }));
  const ids = new Set(list.map((f) => f.id)), add = list.filter((f) => !old.has(f.id)), drop = st.fixes.filter((f) => !ids.has(f.id)).map((f) => { const e = st.pool[f.id.slice(1)]; return e ? { ...f, n: tries(e), g: Math.round(best1(e) * 100) } : f; });
  st.fixes = list;
  st.out += drop.length;
  return { add, drop };
}
export const logLine = (f, good) => `${good ? "直した" : "取り消した"}【${f.dn1}】${fixMini(f)}（別の試合もあわせて${f.n}組打ち直して、勝つ見込み${f.g > 0 ? "+" : ""}${f.g}%）`;
// 1戦の勝ち負け。hits：この試合で使った直しの id。won：直すCPUが勝ったか（null＝決着なし）
// → { drop:[外した直し], ev:"check"|"good"|"reset"|"" }
export function afterGame(st, won, hits = []) {
  st.n++;
  if (won == null) return { drop: [], ev: "" };
  const used = new Set(hits);
  st.fixes.forEach((f) => { if (used.has(f.id)) f[won ? "w" : "l"]++; });
  const bad = st.fixes.filter((f) => f.l - f.w >= Math.max(6, 2.5 * Math.sqrt(f.w + f.l))), out = new Set(bad.map((f) => f.id)); // 運で外さない（よく使う直しほど、差を大きく見る）
  st.fixes = st.fixes.filter((f) => !out.has(f.id));
  out.forEach((id) => st.pool[id.slice(1)] && (st.pool[id.slice(1)].x = 1));
  st.out += bad.length;
  const c = st.chk || st.run;
  c.n++;
  c[won ? "w" : "l"]++;
  let ev = "";
  if (st.chk && bad.length) (st.chk = null), (st.run = { w: 0, l: 0, n: 0 }), (ev = "reset"); // 確かめの途中で中身が変わった：数え直す
  else if (st.fixes.length || st.chk) {
    const v = verdict(c);
    if (v === "strong") { if (st.chk) (ev = "good"), (st.won = { ...c, at: Date.now(), fixes: st.fixes.map((f) => ({ ...f })) }), (st.chk = null), (st.run = { w: 0, l: 0, n: 0 }); else (st.chk = { w: 0, l: 0, n: 0 }), (ev = "check"); }
    else if (v === "none") {
      Object.assign(st, { chk: null, run: { w: 0, l: 0, n: 0 } }); // 勝ち越せない：数え直して続ける（直しの入れかえは、打ち直しの結果で決める）
      ev = "reset";
    }
  }
  return { drop: bad, ev };
}
// 環境が変わって使わなくなったデッキの直しを外す。decks：今使うデッキ [{ cards }]
export function pruneRev(st, decks) {
  const N = decks.map((d) => names(d.cards)), fit = (f) => N.some((n) => fitDeck(f.d, n)), a = st.fixes.length;
  if (!st.chk) st.fixes = st.fixes.filter(fit);
  const gone = Object.keys(st.dk).filter((k) => !fit({ d: st.dk[k].n }));
  if (gone.length) gone.forEach((k) => delete st.dk[k]), (st.pool = Object.fromEntries(Object.entries(st.pool).filter(([, e]) => st.dk[e.d])));
  return a - st.fixes.length;
}
export const addLog = (st, line, now = Date.now()) => (st.log = [...(st.log || []), { at: now, t: String(line).slice(0, 200) }].slice(-60));
// 改善の提案の形
// 勝ち越した時の写し（st.won）→ 提案
export function revProposal(won, ev = "") {
  const c = won, L = won.fixes;
  return {
    key: `selfrev:${L.map((f) => f.id).join("").slice(0, 80)}`, kind: "fix",
    title: `自己対戦の振り返りで見つけた直し${L.length}件`,
    why: L.slice(0, 6).map(fixText).join("／") + (L.length > 6 ? `／ほか${L.length - 6}件` : ""),
    ev: `直しを入れたCPUが、入れる前のCPUに${c.w}勝${c.l}敗（直しを止めてから数え直した分）${ev}`,
    data: { fixes: L.map(({ id, d, k, who, to, over, t }) => ({ id, d, k, ...(who ? { who } : {}), to, over, t })) },
  };
}
export { names as cardNames };
