// 読んだだけだった質問を動かす（25）：残っていた長い場面
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const SV = "煌龍 サッヴァーク", EM = "引き裂かれし永劫、エムラクール", LD = "ラッキー・ダーツ", CD = "世界のY チャクラ・デル・フィン", YB = "超霊淵 ヤバーダン＝ロウ", GE = "∞龍 ゲンムエンペラー", HC = "我竜塔第七層 ハッスル・キャッスル", ER = "宇宙妖精エリンギ", TT1 = "トンカチ・シュモック", IS = "一なる伝印 イワシモンズ", AL = "電脳の女王アリス／不埒な再侵入", DM = "DARK MATERIAL COMPLEX", TK = "テック団の波壊Go！", CT = "天翼 クリティブ-1", BG = "ボルシャック・ドギラゴン", BW = "偽りの王 ヴィルヘルム";
export default [
  { q: 40842, t: "煌龍サッヴァーク：6枚同時に墓地へ置く時も、表向きのシールド3枚で3体残せる", A: { battle: [EM] }, B: { battle: [SV, J, AH], shield: [{ n: F, up: 1 }, { n: F, up: 1 }, { n: F, up: 1 }, LF, LF] }, go: ["atk " + EM], b: [YES, YES, YES, YES], end: (a, b) => (console.log(b.b, b.s, b.g, b.L, a.L), true), v: 1 },
  { q: 48473, t: "ラッキー・ダーツ：唱えている間は、まだシールドを離れていない（Zラッシュは後）", A: { hand: [LD], shield: X(5, "ドラゴンズ・サイン"), battle: ["冥界を統べる新月のハーデス"] }, B: { battle: [{ n: CD, hy: 0 }] }, go: ["spell " + LD], a: ["ドラゴンズ・サイン"], end: (a, b, x) => (console.log(a.g, a.s, a.L, b.L, pw(x.B, "チャクラ")), true), v: 1 },
  { q: 44820, t: "ゲンムエンペラー：ハイパーモードの能力は消えるが、パワー9000はそのまま", A: { battle: [{ n: YB, hy: 1 }], deck: 25 }, B: { hand: [GE] }, go: ["end", "wait 1", "b:put " + GE], end: (a, b, x) => (console.log(a.b, b.b, pw(x.A, "ヤバーダン"), a.L), true), v: 1 },
  { q: 49036, t: "G城が置き換えで墓地に置かれたら、S・トリガー・プラスの追加能力は得ない", A: { battle: [BS] }, B: { shield: [{ n: HC, up: 1 }, ER] }, go: ["atk " + BS], a: ["シールド0+シールド1"], b: [YES, YES], end: (a, b) => (console.log(a.b, b.b, b.s, b.g, b.L), true), v: 1 },
  { q: 439262, t: "ダイナモ：2体目は2回、3体目は「タップした時」を3つ持つ", A: { battle: X(3, IS) }, go: ["atk " + IS], a: [YES, YES, YES, YES, YES, YES], end: (a) => (console.log(a.b, a.h, a.L), true), v: 1 },
  { q: 45546, t: "波壊Go：下のツインパクトを戻しても、COMPLEXは離れない", A: { hand: [TK] }, B: { battle: [{ n: DM, under: [AL] }, AL] }, go: ["spell テック団"], a: ["効果 1", YES], end: (a, b) => (console.log(b.b, b.h, a.L, b.L), true), v: 1 },
  { q: 40249, t: "革命0トリガー2枚：クリティブ-1が先に山札の下へ、そのあと出た時の効果", A: { battle: [CT] }, B: { hand: [BG, BG], shield: [], mana: X(7, F), deck: [BW, F, F, BW, F, F, F] }, go: ["atk " + CT], b: ["宣:ドギラゴン", "宣:ドギラゴン", YES], end: (a, b) => (console.log(a.b, b.b, b.h, b.deck, b.L), true), v: 1 },
  { q: 402491, t: "クリティブ-1：自分のターンでも、相手の大きいクリーチャーは山札の下", A: { battle: [CT] }, B: { hand: [BW], mana: X(7, F) }, go: ["b:put " + BW], end: (a, b) => (console.log(a.b, b.b, a.L, b.L), true), v: 1 },
  { q: 402492, t: "クリティブ-1：革命0トリガー1枚", A: { battle: [CT] }, B: { hand: [BG], shield: [], mana: X(7, F), deck: [BW, F, F, BW, F, F, F] }, go: ["atk " + CT], b: ["宣:ドギラゴン", YES], end: (a, b) => (console.log(a.b, b.b, b.h, b.deck, a.L, b.L), true), v: 1 },
];
