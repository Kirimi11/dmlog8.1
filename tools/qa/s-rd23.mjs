// 読んだだけだった質問を動かす（23）：常在の効果の残り
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const K9 = "「K」-9+9+9", BD = "聖魔連結王 バロディアス", BJ = "ベニジシ・スパイダー", BB = "電脳大河バタフライ・ブランデ", PS = "スペース・セブ・ポセイドン", KNR = "スパダチ ケントナークR", ZJ = "卍 月ガ・リュザーク 卍／卍・獄・殺";
export default [
  { q: 47926, t: "K999：マナから出すEXライフ持ちは、シールド化もする（出た時は無視）", A: { hand: [K9], battle: [J], mana: [LF, BD, BS, ...X(11, LF)] }, opt: { payMana: true }, B: { battle: [F] }, go: ["atk " + J], a: ["宣:9", `${BD}+${BS}`, `${BD}+${BS}`], end: (a, b) => (console.log(a.b, a.s.length, b.b, a.L), has(a.b, "バロディアス") && a.s.length === 6 && b.b.length === 1), v: 1 },
  { q: 36188, t: "ベニジシ・スパイダー：ターンのはじめのドローも数える", A: { hand: [BJ] }, B: { hand: ["エナジー・ライト"] }, go: ["end", "wait 1", "b:spell エナジー", "b:end", "wait 1"], a: ["宣:ベニジシ"], end: (a, b) => (console.log(a.b, b.h.length, a.L), no(a.b, "ベニジシ") || b.h.length >= 3), v: 1 },
  { q: 361882, t: "ベニジシ・スパイダー：はじめの1枚＋2枚で3枚", A: { hand: [BJ] }, B: { hand: ["エナジー・ライト"] }, go: ["end", "wait 1", "b:end", "wait 1", "end", "wait 1", "b:spell エナジー", "b:end", "wait 1"], a: ["宣:ベニジシ"], end: (a, b) => (console.log(a.b, b.h.length, a.L), has(a.b, "ベニジシ")), v: 1 },
  { q: 36752, t: "ドラクロワ：能力が書かれていないクリーチャーだけ+6000・さらに1枚", A: { battle: ["解放の女傑 ドラクロワ", "アクア・ビークル"] }, go: ["atk アクア・ビークル"], end: (a, b) => (console.log(b.s.length, a.L), b.s.length === 3), v: 1 },
  { q: 367522, t: "ドラクロワ：能力が書かれているクリーチャーには働かない", A: { battle: ["解放の女傑 ドラクロワ", "アクア・ハルカス"] }, go: ["atk アクア・ハルカス"], end: (a, b) => (console.log(b.s.length), b.s.length === 4), v: 1 },
  { q: 36454, t: "ポセイドン：ほかのエイリアンのスペース・チャージを得る。文明が合わなければ何もしない", A: { battle: [PS, "鎧亜戦隊ディス・マジシャン"], hand: ["予言者クルト"], grave: [J] }, go: [fx("A", [{ k: "pick", from: "hand", n: 1, may: false, to: "mana", f: {}, cond: "マナへ" }])], a: ["予言者"], end: (a) => (console.log(a.h, a.m, a.L), a.h.length === 0 && a.m.length === 1), v: 1 },
  { q: 364542, t: "ポセイドン：闇のカードを置けば、2体分のスペース・チャージ", A: { battle: [PS, "鎧亜戦隊ディス・マジシャン"], hand: [J], grave: [BS, "アクア・ハルカス"] }, go: [fx("A", [{ k: "pick", from: "hand", n: 1, may: false, to: "mana", f: {}, cond: "マナへ" }])], a: [J, BS, "ハルカス"], end: (a) => (console.log(a.h, a.m, a.L), a.h.length === 2), v: 1 },
];
