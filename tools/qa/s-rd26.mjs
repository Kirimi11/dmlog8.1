// 読んだだけだった質問を動かす（26）：残っていた長い場面の続き
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const CX = "CRYMAX ジャオウガ", HK = "ハッスル・キャッスル", SG = "Σ龍", TS = "トンカチ・シュモック", AM = "阿修羅ムカデ", UR = "裏切の決闘", HB = "光牙忍ハヤブサマル";
const fortB = (x) => x.B.S().change("点検：城", (s) => { s.cards[x.find(x.B, "ハッスル")].fort = s.z.shield[0]; });
export default [
  { q: 41462, t: "CRYMAX ジャオウガ：要塞化している城も1枚に数える（城とそのシールドを残せば、残り1枚）", A: { hand: [CX] }, B: { shield: [LF, J, BS, AH, F], battle: [HK] }, go: [fortB, "put " + CX], a: ["シールド0+シールド1+シールド2"], b: ["シールド0+シールド1+シールド4", "効果 2"], end: (a, b) => b.s.length === 2 && has(b.b, "ハッスル") },
  { q: 49551, t: "トンカチ・シュモック：Σ龍1体を4回戻そうとして、追加のターンを得る", A: { battle: [TS, SG] }, go: ["atk " + TS], a: ["効果 1"], end: (a, b, x) => has(a.b, "Σ龍") && x.A.st().xturn === 1 },
  { q: 46958, t: "裏切の決闘のニンジャ・K3 と ハヤブサマルのニンジャ・ストライク4 を同時に宣言", A: { battle: [J] }, B: { battle: ["斬隠蒼頭龍バイケン"], hand: [UR, HB], mana: [KZ, KZ, KZ, KZ, F, F, F] }, go: ["atk ジェニー"], b: ["宣:裏切", "宣:ハヤブサ", "裏切", "バイケン", J, "no", YES, F], end: (a, b) => a.b.length === 0 && has(b.g, "裏切") && has(b.h, "ハヤブサ") },
  { q: 469582, t: "先にニンジャ・ストライクを解決すると、ニンジャ・Kは使えない", A: { battle: [J] }, B: { battle: ["斬隠蒼頭龍バイケン"], hand: [UR, HB], mana: [KZ, KZ, KZ, KZ, F, F, F] }, go: ["atk ジェニー"], b: ["宣:ハヤブサ", "宣:裏切", "バイケン", "no", "バイケン"], end: (a, b) => has(b.b, "ハヤブサマル") && has(b.h, "裏切") && a.b.length === 1 },
  { q: 41463, t: "CRYMAX ジャオウガ：自分の城も1枚に数える", A: { hand: [CX], shield: [LF, J, BS], battle: [HK] }, go: [(x) => x.A.S().change("点検：城", (s) => { s.cards[x.find(x.A, "ハッスル")].fort = s.z.shield[0]; }), "put " + CX], a: ["効果 1"], end: (a) => a.s.length === 3 && has(a.g, "ハッスル") },
];
