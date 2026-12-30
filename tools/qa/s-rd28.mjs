// 残っていた違い（12-27 の2）：自分どうし・相手どうしのバトルでの「かわりにバトルさせてもよい」、オラマッハ・ザ・ジョニーの窓、進化GV・Ω／超無限進化・Ω とヨミノ晴明R
import { F } from "./lib.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length >= k;
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", KJ = "KENJI-番練羅999", TR = "終獣縫合 テクノローバル", GG = "伝説の逆転撃", GO = "爆龍羅王 ゴリナボルト", OR = "オラマッハ・ザ・ジョニー", KH = "デーモン・ハンド", UM = "邪桃臨界怒刀脚", MS = "ムーンベル シアン";
const some = (l, n) => l.some((x) => x.includes(n)); // eslint-disable-line no-unused-vars
const ask = (...l) => (x) => { let i = 0; x.A.w.__dmAsk = (q) => ((x.asked = (x.asked || 0) + 1), l[Math.min(i++, l.length - 1)]); }; // 自分に聞く小さい窓への答え
const tap = (x, P, n) => { const s = P.st(); return s.z.battle.some((b) => s.cards[b].n.includes(n) && s.cards[b].tap); };
export default [
  { q: 48917, t: "自分どうしのバトル：自分の KENJI にかわりにバトルさせられる", A: { battle: [J, DR, KJ], hand: [GG] }, B: {}, go: [ask(true), "spell 伝説"], a: ["自分のクリーチャー2体", J + "+" + DR], end: (a, b, x) => x.asked === 1 && has(a.b, J) && has(a.b, "KENJI") && has(a.g, DR) },
  { q: 489172, t: "自分どうしのバトル：両方の側で聞いて、使わなければそのままバトルする", A: { battle: [J, DR, KJ], hand: [GG] }, B: {}, go: [ask(false), "spell 伝説"], a: ["自分のクリーチャー2体", J + "+" + DR], end: (a, b, x) => x.asked === 2 && has(a.g, J) && has(a.b, "KENJI") && has(a.b, DR) },
  { q: 489173, t: "自分どうしのバトル：もう一方の側のかわりにもできる", A: { battle: [J, J, KJ], hand: [GG] }, B: {}, go: [ask(false, true), "spell 伝説"], a: ["自分のクリーチャー2体", J + "+" + J], end: (a, b, x) => x.asked === 2 && has(a.b, J) && has(a.b, "KENJI") && has(a.g, J) },
  { q: 489174, t: "自分どうしのバトル：「相手クリーチャーとバトルする時」の物は使えない", A: { battle: [J, DR, TR], hand: [GG] }, B: {}, go: [ask(true), "spell 伝説"], a: ["自分のクリーチャー2体", J + "+" + DR], end: (a, b, x) => !x.asked && has(a.g, J) && has(a.b, "テクノローバル") && has(a.b, DR) },
  { q: 489175, t: "自分どうしのバトル：スーパーガードマンはタップしてバトルする", A: { battle: [J, DR, GO], hand: [GG] }, B: {}, go: [ask(true), "spell 伝説"], a: ["自分のクリーチャー2体", J + "+" + DR], end: (a, b, x) => x.asked === 1 && has(a.b, J) && has(a.g, DR) && tap(x, x.A, "ゴリナボルト") },
  { q: 489176, t: "相手どうしのバトル：相手が、かわりにバトルさせるかを選ぶ", A: { hand: [GG] }, B: { battle: [J, DR, KJ] }, go: ["spell 伝説"], a: ["効果 2", J + "+" + DR], b: ["使う"], end: (a, b) => has(b.b, J) && has(b.b, "KENJI") && has(b.g, DR) },
  { q: 489177, t: "相手どうしのバトル：使わなければそのままバトルする", A: { hand: [GG] }, B: { battle: [J, DR, KJ] }, go: ["spell 伝説"], a: ["効果 2", J + "+" + DR], b: ["使わない"], end: (a, b) => has(b.g, J) && has(b.b, "KENJI") && has(b.b, DR) },
  { q: 489178, t: "相手どうしのバトル：「相手クリーチャーとバトルする時」の物は聞かない", A: { hand: [GG] }, B: { battle: [J, DR, TR] }, go: ["spell 伝説"], a: ["効果 2", J + "+" + DR], end: (a, b) => has(b.g, J) && has(b.b, "テクノローバル") && has(b.b, DR) },
  { q: 48918, t: "効果のバトル：ターン・プレイヤーが使えば、相手は使えない", A: { battle: [J, KJ], hand: [UM] }, B: { battle: [DR, KJ] }, go: [ask(true), "spell 邪桃"], a: [J, DR], b: ["使う"], end: (a, b, x) => x.asked === 1 && has(a.b, J) && has(a.b, "KENJI") && has(b.g, DR) && has(b.b, "KENJI") },
  { q: 39132, t: "効果のバトル：ターン・プレイヤーが使わなければ、相手が使える", A: { battle: [J, KJ], hand: [UM] }, B: { battle: [F, KJ] }, go: [ask(false), "spell 邪桃"], a: [J, F], b: ["使う"], end: (a, b, x) => x.asked === 1 && has(a.g, J) && has(a.b, "KENJI") && has(b.b, F) && has(b.b, "KENJI") },
  { q: 391322, t: "効果のバトル：おたがいに使わなければ、もう一度は聞かずにバトルする", A: { battle: [J, KJ], hand: [UM] }, B: { battle: [DR, KJ] }, go: [ask(false), "spell 邪桃"], a: [J, DR], b: ["使わない"], end: (a, b, x) => x.asked === 1 && has(a.g, J) && has(a.b, "KENJI") && has(b.b, DR) && has(b.b, "KENJI") },
  { q: 31832, t: "オラマッハ：捨てられるカードがなくても、同じように待ってから、呪文は使える", A: { hand: [KH] }, B: { battle: [OR], hand: [F] }, go: ["spell " + KH, (x) => { x.w1 = !!x.A.S().nioW && !x.B.S().nioQ; }, "wait 5"], a: [OR], end: (a, b, x) => x.w1 && has(b.g, OR) && has(b.h, F) },
  { q: 318322, t: "オラマッハ：手札がなければ、待たない", A: { hand: [KH] }, B: { battle: [OR] }, go: [(x) => x.B.S().change("点検", (s) => { s.z.deck.push(...s.z.hand); s.z.hand = []; }), "wait 1", "spell " + KH, (x) => { x.w1 = !!x.A.S().nioW; }], a: [OR], end: (a, b, x) => !x.w1 && has(b.g, OR) },
]
.concat((() => {
  const DC = "氷結龍 ダイヤモンド・クレバス", AK = "不敬合成王 ロマティックダム・アルキング", HL = "「復活」の鬼 ヨミノ晴明R", BR = "シャーマン・ブロッコリー", EK = "雪精 エリカッチュ。", MR = "雪精 マリニャン。", SP = "雪精 サエポヨ。";
  return [
    { q: 43336, t: "超無限進化・Ω とヨミノ晴明R：場の進化元は相手が選び、墓地の物は自分が選ぶ", opt: { simple: true }, A: { hand: [DC], battle: [EK, MR], grave: [SP] }, B: { battle: [HL] }, go: ["sum " + DC], a: [SP + "+" + MR], b: [EK], end: (a, b, x) => { const s = x.A.st(), i = s.z.battle.find((q) => s.cards[q].n === DC); return !!i && (s.cards[i].under || []).some((u) => s.cards[u].n.includes("エリカ")) && s.cards[i].under.some((u) => s.cards[u].n === SP) && has(a.b, MR); }, v: 1 },
    { q: 43451, t: "進化GV・Ω とヨミノ晴明R：3つのゾーンから1体ずつ。場の1体は相手が選ぶ", opt: { simple: true }, A: { hand: [AK], battle: [J, DR], grave: [F], mana: [BR] }, B: { battle: [HL] }, go: ["sum " + AK], a: [F + "+" + BR + "+" + J], b: [DR], end: (a, b, x) => { const s = x.A.st(), i = s.z.battle.find((q) => s.cards[q].n === AK); return !!i && (s.cards[i].under || []).some((u) => s.cards[u].n === DR) && has(a.b, J); }, v: 1 },
    { q: 433363, t: "CPUの進化GV・Ω でも、場の進化元は《ヨミノ晴明R》を出している人が選ぶ", cpu: true, opt: { simple: true }, A: { battle: [HL] }, B: { hand: [AK], battle: [J, DR], grave: [F], mana: [BR] }, go: ["b:put " + AK, "wait 8"], a: [DR], end: (a, b, x) => { const s = x.B.st(), i = s.z.battle.find((q) => s.cards[q].n === AK); return !!i && (s.cards[i].under || []).some((u) => s.cards[u].n === DR) && has(b.b, J); }, v: 1 },
    { q: 433362, t: "ヨミノ晴明R がいなければ、場の進化元も自分が選ぶ", A: { hand: [AK], battle: [J, DR], grave: [F], mana: [BR] }, B: { battle: [J] }, go: ["sum " + AK], a: [F + "+" + BR + "+" + J], end: (a) => has(a.b, DR) && some(a.b, AK) },
  ];
})());
