// 自己対戦の振り返り（2026-12-27 ユーザー「一戦ごとに対戦を振り返って修正できるところを自己修正して改善した手で試合をするというのを繰り返す」）。
// 1戦ごと：①負けた側の、比べて迷った場面を1つ選ぶ（pickScene）②その場面から、選んだ手と別の手を、同じ配りで最後まで打ち直す（打つのは呼ぶ側。cpuSelfBg.js＝アプリ・tools/selfplay/review.mjs＝画面なし）
//   ③差がはっきりした手だけを「直し」（cpuFix.js）にする（judgeTry）④次の試合から、直すCPUの席が使う ⑤使った試合で負け越した直しは外す（afterGame）
// 直しをためたCPUが、始める前のCPUに勝ち越したら（逐次検定）、直しを止めて数え直し（確かめ）、もう一度勝ち越したら「改善の提案」に出す。普段のCPUには自動で入れない。
// 本人のデッキの直しは端末の中だけ。画面なしの方は環境デッキ（だれでも見られるリスト）だけ
import { fixText, actText, sitText, fitDeck } from "./cpuFix.js";
import { verdict } from "./cpuSelfReal.js";

export const REV_KEY = "dmlog_cpu_selfrev";
export const blankRev = () => ({ v: 1, n: 0, fixes: [], wait: [], done: {}, seen: {}, log: [], run: { w: 0, l: 0, n: 0 }, chk: null, out: 0 });
export function loadRev() {
  try {
    const j = JSON.parse(localStorage.getItem(REV_KEY) || "null");
    return j && j.v === 1 ? { ...blankRev(), ...j } : blankRev();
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
// もう答えの出た比べの印（短い数字にして残す）
export const tryKey = (deck, x, to) => { let h = 2166136261; for (const c of [deck, x.k, x.who, x.toks[x.pick], to, Object.values(x.s).join("")].join("|")) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); };
// 打ち直す場面：負けた側の記録 recs（SoloPlay の __dmlogRv）から。試し打ちの勝率の差が小さい（迷った）ほど・その後に勝率の見込みが落ちたほど先。
// 何度も出てくる場面（seen）ほど先（直した時に効く試合が多い）。前に答えが出た比べ（done）は選ばない。→ { x（場面）, j（別の手） } か null
export function pickScene(recs, deck, done = {}, rnd = Math.random, seen = {}) {
  const out = [];
  (recs || []).forEach((x, i) => {
    if (x.fix || !x.toks || x.toks.length < 2) return;
    const nx = recs.slice(i + 1).find((y) => y.turn > x.turn && y.rate), r0 = x.rate ? x.rate[x.pick] : 0.5;
    const drop = nx && x.rate ? Math.max(0, r0 - Math.max(...nx.rate)) : 0;
    x.toks.forEach((t, j) => {
      if (j === x.pick || t === x.toks[x.pick] || x.toks.indexOf(t) !== j || done[tryKey(deck, x, t)]) return;
      const often = Math.log2(1 + (seen[tryKey(deck, x, t)] || 0));
      const gap = x.rate ? Math.max(0, r0 - x.rate[j]) : 0.15;
      out.push({ x, j, sc: drop - gap + often * 0.12 + rnd() * 0.1 });
    });
  });
  return out.sort((a, b) => b.sc - a.sc)[0] || null;
}
// 同じ配りで打ち比べた差（+1＝別の手だけ勝ち・-1＝元の手だけ勝ち・0＝同じ）→ "good"（直しにする）・"no"・""（まだ）
export const TRY_MAX = 24;
export function judgeTry(ds, max = TRY_MAX) {
  const n = ds.length, up = ds.filter((d) => d > 0).length, dn = ds.filter((d) => d < 0).length, z = up + dn ? (up - dn) / Math.sqrt(up + dn) : 0;
  if (n >= 8 && z >= 2.4) return "good";
  if ((n >= 4 && up <= dn) || (n >= 8 && z < 1) || (n >= 16 && z < 1.7) || n >= max) return "no";
  return "";
}
// 1試合に出た比べを数える（出た回数の多い物から残す）
export function noteSeen(st, recs, deck) {
  const ks = new Set();
  (recs || []).forEach((x) => (x.toks || []).forEach((t) => t !== x.toks[x.pick] && ks.add(tryKey(deck, x, t))));
  addSeen(st, [...ks]);
  return [...ks];
}
export function addSeen(st, ks) {
  ks.forEach((k) => (st.seen[k] = (st.seen[k] || 0) + 1));
  const l = Object.entries(st.seen);
  if (l.length > 3000) st.seen = Object.fromEntries(l.sort((a, b) => b[1] - a[1]).slice(0, 1500));
}
let seq = 0;
// 打ち比べの結果を足す。h：{ key, deck（名前）, d（カード名）, x の要るところ, ds }
export function addTry(st, h, now = Date.now()) {
  const v = judgeTry(h.ds, h.max), up = h.ds.filter((d) => d > 0).length, dn = h.ds.filter((d) => d < 0).length;
  const f = { id: `f${now.toString(36)}${(seq++).toString(36)}`, d: h.d, k: h.k, ...(h.who ? { who: h.who } : {}), to: h.to, over: h.over, s: h.s, at: now, up, dn, m: h.ds.length, w: 0, l: 0 };
  if (v) st.done[h.key] = v === "good" ? 1 : 2;
  if (v === "good") {
    const to = st.chk ? "wait" : "fixes"; // 確かめの間は中身を変えない。次の回から使う
    st[to] = st[to].filter((g) => !(g.k === f.k && g.who === f.who && g.over === f.over && JSON.stringify(g.s) === JSON.stringify(f.s) && fitDeck(g.d, f.d)));
    st[to].push(f);
  }
  const ks = Object.keys(st.done);
  if (ks.length > 1500) ks.slice(0, 300).forEach((k) => delete st.done[k]);
  return { v, f, up, dn };
}
export const logLine = (h, r) => r.v === "good"
  ? `直した：${h.deck}の${fixText(r.f)}（打ち直して${r.up}回良くなり、${r.dn}回悪くなった）`
  : `${h.deck}の${sitText(h.s)}の場面で、${actText(h.k, h.over, h.who)}かわりに、${actText(h.k, h.to, h.who)}手を${h.ds.length}回ためした。${r.v ? "良くならないので、そのまま" : "まだ決められない（次に続き）"}`;
// 1戦の勝ち負け。hits：この試合で使った直しの id。won：直すCPUが勝ったか（null＝決着なし）
// → { drop:[外した直し], ev:"check"|"good"|"reset"|"" }
export function afterGame(st, won, hits = []) {
  st.n++;
  if (won == null) return { drop: [], ev: "" };
  const used = new Set(hits);
  st.fixes.forEach((f) => { if (used.has(f.id)) f[won ? "w" : "l"]++; });
  const bad = st.fixes.filter((f) => f.l - f.w >= 4), out = new Set(bad.map((f) => f.id));
  st.fixes = st.fixes.filter((f) => !out.has(f.id));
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
      // 勝ち越せない：使った試合で勝ち越していない直しを外して、続きから
      const keep = st.fixes.filter((f) => f.w > f.l || !(f.w + f.l));
      st.out += st.fixes.length - keep.length;
      Object.assign(st, { fixes: keep, chk: null, run: { w: 0, l: 0, n: 0 } });
      ev = "reset";
    }
  }
  if (!st.chk && st.wait.length) (st.fixes = [...st.fixes, ...st.wait]), (st.wait = []);
  return { drop: bad, ev };
}
// 環境が変わって使わなくなったデッキの直しを外す。decks：今使うデッキ [{ cards }]
export function pruneRev(st, decks) {
  const N = decks.map((d) => names(d.cards)), fit = (f) => N.some((n) => fitDeck(f.d, n)), a = st.fixes.length;
  if (!st.chk) st.fixes = st.fixes.filter(fit);
  st.wait = st.wait.filter(fit);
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
    data: { fixes: L.map(({ id, d, k, who, to, over, s }) => ({ id, d, k, ...(who ? { who } : {}), to, over, s })) },
  };
}
export { names as cardNames };
