// 読んだだけだった質問を動かす（25）：残っていた長い場面
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const SV = "煌龍 サッヴァーク", EM = "引き裂かれし永劫、エムラクール", LD = "ラッキー・ダーツ", CD = "世界のY チャクラ・デル・フィン", YB = "超霊淵 ヤバーダン＝ロウ", GE = "∞龍 ゲンムエンペラー", HC = "我竜塔第七層 ハッスル・キャッスル", ER = "宇宙妖精エリンギ", TT1 = "トンカチ・シュモック", IS = "一なる伝印 イワシモンズ", AL = "電脳の女王アリス／不埒な再侵入", DM = "DARK MATERIAL COMPLEX", TK = "テック団の波壊Go！", CT = "天翼 クリティブ-1", BG = "ボルシャック・ドギラゴン", BW = "偽りの王 ヴィルヘルム";
const dyn = (n, k) => (x) => { const t = x.A.st(), l = t.z.battle.filter((b) => t.cards[b].n.includes(n)); return x.fx(x.A, [{ k: "dynamo", src: l[k || 0] }]); }, GR = "力持ちのジェロン";
export default [
  { q: 43926, t: "ダイナモ：2体目は「タップした時」を2つ、その次へは2つとも渡る", A: { battle: [IS, IS, GR] }, go: [dyn("イワシ"), "wait 1", dyn("イワシ", 1), "wait 1", "atk " + GR], a: ["/イワシ/", YES, "/ジェロン/", YES, YES, YES, YES], end: (a) => a.h.length === 5 },
  { q: 439262, t: "ダイナモ：「攻撃する時」も渡る", A: { battle: ["乱射砲機バルマガン", GR] }, B: { battle: [F] }, go: [dyn("バルマガン"), "atk " + GR], a: ["/ジェロン/"], end: (a, b) => tapd(b.b, F) },
  { q: 439263, t: "ダイナモ：「攻撃してブロックされなかった時」も渡る", A: { battle: ["食いしん坊チャロック", GR] }, go: [dyn("チャロック"), "atk " + GR], a: ["/ジェロン/", YES], end: (a) => a.m.length === 1 },
  { q: 40842, t: "煌龍サッヴァーク：6枚同時に墓地へ置く時も、表向きのシールド3枚で3体残せる", A: { battle: [EM] }, B: { battle: [SV, J, AH], shield: [{ n: F, up: 1 }, { n: F, up: 1 }, { n: F, up: 1 }, LF, LF] }, go: ["atk " + EM], b: ["効果 1", "効果 1", "効果 1"], end: (a, b) => b.b.length === 3 && b.g.filter((n) => n.includes(F)).length === 3, v: 1 },
  { q: 48473, t: "ラッキー・ダーツ：唱えている間は、まだシールドを離れていない（Zラッシュは後）", A: { hand: [LD], shield: X(5, "ドラゴンズ・サイン"), }, B: { battle: [{ n: CD, hy: 0 }] }, go: ["spell " + LD], a: ["ドラゴンズ・サイン"], end: (a, b, x) => a.s.length === 4 && has(a.g, "ドラゴンズ・サイン") && pw(x.B, "チャクラ") === 7500 },
  { q: 44820, t: "ゲンムエンペラー：ハイパーモードの能力は消えるが、パワー9000はそのまま", A: { battle: [{ n: YB, hy: 1 }], deck: 25 }, B: { hand: [GE] }, go: ["end", "wait 1", "b:put " + GE], end: (a, b, x) => a.b.length === 1 && pw(x.A, "ヤバーダン") === 9000 },
  { q: 49036, t: "G城が置き換えで墓地に置かれたら、S・トリガー・プラスの追加能力は得ない", A: { battle: [BS] }, B: { shield: [{ n: HC, up: 1 }, ER] }, go: ["atk " + BS], a: ["シールド0+シールド1"], b: [YES, YES], end: (a, b) => has(b.b, "エリンギ") && has(b.g, "ハッスル") && a.b.length === 1 && !b.L.some((l) => /エリンギ》の効果：.*をタップ|すべてタップ/.test(l)) },
  { q: 45546, t: "波壊Go：下のツインパクトを戻しても、COMPLEXは離れない", A: { hand: [TK] }, B: { battle: [{ n: DM, under: [AL] }, AL] }, go: ["spell テック団"], a: ["効果 1", YES], end: (a, b) => b.b.length === 1 && b.h.length >= 1 },
  { q: 40249, t: "革命0トリガー2枚：クリティブ-1が先に山札の下へ、そのあと出た時の効果", A: { battle: [CT] }, B: { hand: [BG, BG], shield: [], mana: X(7, F), deck: [BW, F, F, BW, F, F, F] }, go: ["atk " + CT], b: ["宣:ドギラゴン", "宣:ドギラゴン", YES], end: (a, b) => no(b.b, "ヴィルヘルム") && b.h.length === 1 && has(a.g, "クリティブ") },
  { q: 402491, t: "クリティブ-1：自分のターンでも、相手の大きいクリーチャーは山札の下", A: { battle: [CT] }, B: { hand: [BW], mana: X(7, F) }, go: ["b:put " + BW], end: (a, b) => no(b.b, "ヴィルヘルム") },
  { q: 402492, t: "クリティブ-1：革命0トリガー1枚", A: { battle: [CT] }, B: { hand: [BG], shield: [], mana: X(7, F), deck: [BW, F, F, BW, F, F, F] }, go: ["atk " + CT], b: ["宣:ドギラゴン", YES], end: (a, b) => no(b.b, "ヴィルヘルム") },
  { q: 484731, t: "ラッキー・ダーツ：唱えなければ、シールドは離れていない", A: { hand: [LD], battle: ["冥界を統べる新月のハーデス"] }, B: { battle: [CD] }, go: ["spell " + LD], end: (a, b, x) => a.s.length === 5 && pw(x.B, "チャクラ") === 4000 },
  { q: 45900, t: "ミッツァイル：4体破壊しようとして1体残っても、コストは8減る。GR召喚は実際の3体分", opt: { payMana: true }, A: { battle: ["CRYMAX ジャオウガ", J, AH, F], hand: ["BAKUOOON・ミッツァイル"], mana: ["ボルシャック・ドラゴン"], grave: 0, gr: X(6, "マシンガン・トーク") }, go: ["use BAKU"], a: ["ジャオウガ+ジェニー+ハルカス+クルト"], end: (a) => a.b.length === 5 && has(a.b, "ジャオウガ") },
];
