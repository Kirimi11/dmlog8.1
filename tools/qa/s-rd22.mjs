// 読んだだけだった質問を動かす（22）：選び方・その他の残り
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const PM0 = 0, PM = { opt: { payMana: true } }, MG = "始虹帝 ミノガミ", QX = "Q.Q.QX.／終葬 5.S.D.", GK = "黒神龍ギョウテン・キョウテイ", ZK = "ゼッコウチョ", SDG = "黒神龍サイデスカ・ガンマスター", TWN = "偽りの王 ナンバーナイン／歓喜の歌";
export default [
  { q: 32424, t: "ミノガミ：Q.Q.QX.の横向きのカードを引く負けも、無敵虹帝で防げる", A: { battle: [MG], mana: X(8, TWN), deck: X(8, F), hand: ["エナジー・ライト", "エナジー・ライト"] }, B: { battle: [QX] }, go: ["end", "wait 1", "b:atk " + QX, "b:end", "wait 1", "spell エナジー", "spell エナジー", "wait 1"], a: [X(8, TWN).join("+")], end: (a, b) => (console.log(a.d.length, a.m.length, a.h, a.L.slice(-8), b.L.slice(-4)), a.m.length === 0 && a.d.length === 12 && !a.L.some((l) => /負ける$/.test(l))), v: 1 },
  { q: 31830, t: "ミノガミ：山札切れの負けを、マナのツインパクト8枚で防ぐ", A: { battle: [MG], mana: X(8, TWN), deck: X(1, F), hand: ["エナジー・ライト"] }, go: ["spell エナジー"], a: [X(8, TWN).join("+")], end: (a, b) => (console.log(a.d.length, a.m.length, a.L), a.d.length === 8 || a.d.length === 7), v: 1 },
  { q: 32352, t: "せんすいカンちゃん：戻らなかったクリーチャーの「出た時」も使える", A: { battle: ["せんすいカンちゃん", "スゴ腕プロジューサー／りんご娘はさんにんっ娘"], gr: X(3, "ジェイ-SHOCKER") }, go: ["atk せんすい"], a: ["スゴ腕", "スゴ腕"], end: (a) => (console.log(a.b, a.h, a.L), has(a.b, "SHOCKER")), v: 1 },
  { q: 36728, t: "ギョウテン・キョウテイ：3体をTT能力で破壊", A: { battle: [GK, ZK, SDG], deck: ["真実の名 ゼッキョウ・サイキョウ", F, F] }, go: [(x) => x.A.S().useTT(x.find(x.A, GK))], a: ["ゼッキョウ", "ゼッキョウ"], end: (a) => (console.log(a.b, a.g, a.L), has(a.b, "ゼッキョウ")), v: 1 },
  { q: 37478, t: "マーシャル・タッチ：効果で出しても、場に出た時に使える", A: { battle: [BS], hand: ["E-GO55"] }, go: ["put E-GO55"], a: [BS], end: (a) => (console.log(a.b, a.h, a.L), a.h.length === 1), v: 1 },
  { q: 37646, t: "ダイナモ：バルマガンの能力を加えても、バルマガンは自分の能力を持ち続ける", A: { battle: ["一なる伝印 イワシモンズ", "乱射砲機バルマガン"] }, B: { battle: [J, BS] }, go: ["atk 一なる", "atk 乱射"], a: ["バルマガン", J, BS], end: (a, b) => (console.log(a.b, b.b, a.L), true), v: 1 },
  { q: 40253, t: "青空の大波：ザハ・エルハがいれば、シールドゾーンにとどまる", A: { battle: ["接続 CS-20", "極幻空 ザハ・エルハ", "常氷接続 オプティマス・ブリザード"], shield: [{ n: "「青空の大波」", up: true }, F], mana: X(3, LF) }, go: ["end", "wait 1", "b:end", "wait 2", "end", "wait 1"], end: (a) => (console.log(a.b, a.s, a.m.length, a.L), true), v: 1 },
];
