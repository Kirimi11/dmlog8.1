// ループの手順書の「盤面を作る所まで」（2026-12-28）。cpuFlags().bookin（1か、下の knob）か、自己対戦の席の __dmlogBookIn の時だけ。
// 足りない部品がいちばん少ない手順書を1つ選び、定石（cpuJoseki.js）の部品の形にして joPs に足す：残す・先に取る・場に立てる・捨てる順・マナに置く物は、全部そちらの仕組みのまま動く
// 強いループも選べる手の1つにすぎない：足りない部品が near 枚より多い時は何も足さない（ふつうに戦う）。とどめが見える番・負けそうな番は、呼ぶ側（SoloPlay）が今まで通り先に決める
import { ANY } from "./cpuBook.js";

export const KNOBS = [ // 練習で比べる形。はじめの物がふつうの形
  { id: "n2", near: 2, stand: 1 }, // あと2枚から、部品を残して場に立てる
  { id: "n1", near: 1, stand: 1 },
  { id: "n3", near: 3, stand: 1 },
  { id: "k2", near: 2, stand: 0 }, // 残すだけ。立てるのはいつもの考えのまま
];
export const knobOf = (id) => KNOBS.find((k) => k.id === id) || KNOBS[0];
const FILL = /^(予言者クルト|天災 デドダム|アクア・ガード|凶戦士ブレイズ・クロー)$/;
const ok = (n) => n && n !== ANY && !FILL.test(n);
const tally = (l) => l.filter(ok).reduce((o, n) => ((o[n] = (o[n] || 0) + 1), o), {});
const cache = new WeakMap();
// 手順書 → 場所ごとの要る枚数
export function wants(b) {
  let w = cache.get(b);
  if (!w) { const d = b.need; cache.set(b, (w = { battle: tally([...d.battle.map((x) => x.n), ...d.aux]), hand: tally(d.hand), grave: tally(d.grave), mana: tally(d.mana) })); }
  return w;
}
// 今の盤面 st（hand・mana・battle・grave：名前の配列）で足りない部品 → { miss:[{ n, z, k }], n }。手札にある物は、場・墓地・マナへ動かせるので「ある」に数える
export function short(b, st) {
  const w = wants(b), have = { hand: tally(st.hand), battle: tally(st.battle), grave: tally(st.grave), mana: tally(st.mana) }, miss = [];
  for (const z of ["hand", "battle", "grave", "mana"]) for (const [n, k] of Object.entries(w[z])) {
    let r = k - Math.min(k, z === "hand" ? 0 : have[z][n] || 0);
    const h = Math.min(r, have.hand[n] || 0);
    have.hand[n] = (have.hand[n] || 0) - h; r -= h;
    if (r > 0) miss.push({ n, z, k: r });
  }
  return { miss, n: miss.reduce((a, x) => a + x.k, 0) };
}
// → { b, miss, parts, keep:Set（ふつうのカードとして使わない手札の部品） } か null
export function bookPlan(list, st, knob = () => KNOBS[0], worth = () => 1) {
  let best = null;
  for (const b of list) {
    const kn = b.side ? null : knob(b); // null：この手順書は目指さない
    if (!kn) continue;
    if ((b.need.deckMax != null && st.deck > b.need.deckMax + 2) || (b.need.shMax != null && st.shield > b.need.shMax)) continue; // 山札・シールドが減ってからでないと始まらない物は、まだ目指さない
    const s = short(b, st);
    if (s.n > kn.near) continue;
    const v = worth(b);
    if (!(v > 0)) continue;
    if (!best || s.n < best.s.n || (s.n === best.s.n && v > best.v)) best = { b, s, v, kn };
  }
  if (!best) return null;
  const { b, s, kn } = best, w = wants(b), names = [...new Set([...Object.keys(w.battle), ...Object.keys(w.hand)])], parts = [];
  if (kn.stand) Object.entries(w.battle).forEach(([n, t]) => parts.push({ k: "stand", n, t }));
  names.forEach((n) => parts.push({ k: "spare", n, t: (w.battle[n] || 0) + (w.hand[n] || 0) }));
  const g = Object.keys(w.grave).filter((n) => !names.includes(n)), m = Object.keys(w.mana).filter((n) => !names.includes(n) && !g.includes(n));
  if (g.length) parts.push({ k: "toss", l: g });
  m.filter((n) => !st.mana.includes(n)).forEach((n) => parts.push({ k: "mana", n }));
  return { b, miss: s.miss, n: s.n, parts, keep: new Set(Object.keys(w.hand).filter((n) => !w.battle[n] && st.hand.filter((x) => x === n).length <= w.hand[n])) };
}
// 練習の記録：なぜ盤面ができなかったか。seen：その試合でいちばん惜しかった時の { n, miss, t }、end：終わりの場所（名前の配列）
export function whyNot(seen, end) {
  if (!seen) return "部品が集まらない";
  if (!seen.n) return seen.bm && seen.bm.length ? `部品は持ったが、${seen.bm[0]}` : "盤面はできたが、回す値打ちがなかった";
  const x = seen.miss[0], at = ["mana", "grave", "battle", "hand"].find((z) => z !== x.z && (end[z] || []).includes(x.n));
  return `《${x.n}》が${at ? { mana: "マナに行った", grave: "墓地に行った", battle: "場に出た", hand: "手札に残った" }[at] : "来なかった"}`;
}
