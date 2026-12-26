// 読んだだけだった質問を動かす（24）：選び方の残り
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const EN = "エツナブ・ナワル", UZ9 = "「呪」の頂 サスペンス", KNR = "スパダチ ケントナークR", ZJ = N("卍 月ガ・リュザーク 卍／卍・獄・殺");
export default [
  { q: 38637, t: "シールド1つを選んでマナへ：重なったカードは全部マナへ、城は墓地へ", A: { hand: [EN] }, B: { shield: [{ n: F, under: [J, BS], }, F], battle: ["ハッスル・キャッスル"] }, go: [(x) => x.B.S().change("点検：城", (s) => { s.cards[x.find(x.B, "ハッスル")].fort = s.z.shield[0]; }), "put " + EN], a: ["シールド0"], end: (a, b) => b.s.length === 1 && b.m.length === 3 && has(b.g, "ハッスル") },
  { q: 36627, t: "「呪」の頂サスペンス：重なったシールドは、カードを1枚ずつ選ぶ", A: { hand: [UZ9] }, B: { shield: [{ n: LF, under: ["ゴースト・タッチ"] }, F], hand: [J] }, go: ["sum " + UZ9], a: ["効果 3", "シールド0", "ゴースト"], end: (a, b) => b.s.length === 1 && has(b.g, F) && has(b.g, LF) },
  { q: 39066, t: "キリフダReVo：ターンの終わりに無月の門・絶で召喚しても、マナに置かれる", A: { grave: [...X(5, "堕魔 グリギャン"), ZJ], hand: ["堕魔 グリギャン"] }, B: { battle: [J], hand: [KNR], mana: X(6, "モモキングダムX").map(() => N("ボルシャック・モモキングNEX")) }, go: ["end", "wait 1", "b:atk " + J, "wait 0.5", fx("A", [{ k: "pick", from: "hand", n: 1, may: false, to: "grave", f: {}, cond: "墓地へ" }]), "b:end", "wait 1"], b: ["=/^召喚（/"], a: ["グリギャン", "宣:リュザーク", X(6, "グリギャン").join("+")], end: (a, b) => a.b.length === 0 && a.m.length === 7 },
];
