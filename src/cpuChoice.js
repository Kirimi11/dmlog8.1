// CPU の、効果の中の選択（担当 cpureal・12-28。強化のスイッチ choice）。カードの名前は見ない。
// 前は「手札に加えるかマナゾーンに置く」（《地龍神の魔陣》など）で行き先のボタンを一度も押さず、文に先に書いてあるほう（手札）になっていた。
// 「どれを手札に加えるか」もいつもコストがいちばん大きいカード、「どれを手放すか」はいちばん小さいカードで、マナの枚数・文明・手札の使い道を見ていなかった。
// 選んだ後の手札とマナで、この先のターンに何を使えるか（cpuPlan.js の makePlan）で候補を並べ、上のいくつかを先読み（cpuLook.js の kind "fx"）で比べて決める。
// 1つだけ試す時：chD 行き先・chH 手札に加える物・chM マナに置く物・chG 捨てる物・chB 場に出す物
import { cpuFlags } from "./cpuFlags.js";
import { AIM_LAM } from "./cpuAim.js";
import { makePlan } from "./cpuPlan.js";

// chH・chG は、測ると良くならなかった（450組ずつで 245→239勝・245→243勝。《ジョジョジョ・ジョーカーズ》などは、コストの大きい切り札を取るほうが少し良い）ので、まとめて入れる分には入っていない
const REST = ["chH", "chG"];
export const chOn = (k) => { const f = cpuFlags(); return f[k] != null ? !!f[k] : !!f.choice && !REST.includes(k); };
export const CH_K = 4; // 先読みで比べる候補の数
export const CH_W = 0.03; // 計画の点の差1つを、試し打ちの勝率いくつ分に数えるか
export const CH_L = 0.4; // 計画で余るマナ1枚の点
const HAND = /手札に(?:加え|戻)/, MANA = /マナゾーンに置/;
// 「手札に加える」「マナゾーンに置く」のどちらかを選ぶモード → { hand, mana }（番号）か null
export function destModes(ax) {
  if (!ax || ax.k !== "modes" || (ax.n || 1) !== 1 || (ax.options || []).length !== 2) return null;
  const t = ax.options.map((o) => String(o.text || "")), h = t.findIndex((x) => HAND.test(x) && !MANA.test(x)), m = t.findIndex((x) => MANA.test(x) && !HAND.test(x));
  return h >= 0 && m >= 0 && t.every((x) => x.length < 40 && !/相手|墓地|破壊|かわりに/.test(x)) ? { hand: h, mana: m } : null;
}
// 手順 ax（next＝次の手順）は、どの種類の選択か → スイッチの名前か null
export function chKind(ax, next) {
  if (!ax || ax.forOpp || ax.either || ax.payCiv || ax.up1 || ax.sumExact || ax.sumMin || ax.sumMax != null || ax.h3 || ax.oniCS) return null;
  if (destModes(ax)) return "chD";
  if (ax.k !== "pick" || ax.from2 || +(ax.n || 1) !== 1) return null;
  const from = ax.from, to = ax.to;
  if (ax.alt) return ["look", "deck", "hand", "mana", "grave"].includes(from) && [to, ax.alt].every((d) => ["hand", "mana"].includes(d)) ? "chD" : null;
  if (to === "hand" && ["look", "deck", "mana", "grave"].includes(from)) return "chH";
  if (to === "mana" && ["hand", "look", "grave"].includes(from)) return "chM";
  if (to === "grave" && from === "hand") return next && (next.k === "borrow" || next.dynN) ? null : "chG";
  if (["battle", "cast"].includes(to) && ["hand", "look", "mana", "grave"].includes(from)) return "chB";
  return null;
}
// 手札 hand（[{ id, n, cost, civ, tags }]）とマナ mana（[[文明]]）で、この先に使えるカードの点。free＝いま使えるマナ（相手の番なら null）
export function stateVal(hand, mana, charged, free, opt = {}) {
  const p = makePlan(hand, mana, charged, { ...opt, ...(free != null ? { free } : {}), beam: 4 });
  // 計画に入らなかった手札も、少しだけ値打ちがある（相手に合わせて選べる・次に引く物と組み合わせる）
  // 余るマナも、これから引くカードに使えるので少し数える（手札だけで考えると、マナを増やす得が小さく見える）
  const left = p ? p.steps.reduce((a, x, k) => a + (k ? Math.min(3, Math.max(0, x.mana - x.used)) * (k < 3 ? 1 : 0.6) : 0), 0) : 0;
  const nx = p ? p.steps[free != null ? 1 : 0] : null;
  return { v: (p ? p.score : 0) + Math.min(6, hand.length) * 0.3 + left * CH_L, nx: nx ? nx.cards : [] };
}
// 候補 l（[{ id, card, to, from, bonus }]。card が null＝選ばない）に、選んだ後の点 v をつけて、よい順に返す
export function rankChoice(l, st, opt = {}) {
  const { hand, mana, charged, free } = st;
  return l.map((x) => {
    let h = hand, m = mana, f = free;
    if (x.card) {
      if (x.from === "hand") h = h.filter((y) => y.id !== x.id);
      if (x.from === "mana") (m = m.filter((y) => y.id !== x.id)), f != null && !(mana.find((y) => y.id === x.id) || {}).tap && f--;
      if (x.to === "hand") h = [...h, x.card];
      if (x.to === "mana") { const tap = x.tap || (x.card.civ || []).length > 1; (m = [...m, { id: x.id, civ: x.card.civ || [], tap }]), f != null && !tap && f++; }
    }
    const r = stateVal(h, m.map((y) => y.civ), charged, f, opt);
    return { ...x, v: r.v + (x.bonus || 0), nx: r.nx.filter((n) => n && n !== "？") };
  }).sort((a, b) => b.v - a.v);
}
// 先読みの答え a と計画の点から決める → { i: 番号, s: それぞれの点（計画の点の単位） }
export function decide(l, a, w = CH_W) {
  if (!a || !a.n || !Array.isArray(a.rate)) return { i: 0, s: l.map((x) => x.v) };
  const s = l.map((x, i) => (a.rate[i] || 0) + (Array.isArray(a.prog) ? AIM_LAM * (a.prog[i] || 0) : 0) + w * (x.v - l[0].v) + (i ? 0 : 0.5 / a.n));
  return { i: s.reduce((m, x, i) => (x > s[m] ? i : m), 0), s: s.map((x) => x / Math.max(w, 1e-3)) };
}
