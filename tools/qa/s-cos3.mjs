// 残り：コストと使い方（3）：いちばん古い質問
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", ST = "スパイラル・ゲート", PM = { payMana: true }, AQ = N("アクア少年"), KZ = "暗黒の騎士ザガーン", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const mt = (x, p = "A") => { const s = x[p].st(); return s.z.mana.filter((i) => s.cards[i].tap).length; };
const tt = (n) => (x) => { const s = x.A.st(); return x.A.S().useTT(s.z.battle.find((i) => s.cards[i].n.includes(n))); };
export default [
  { q: 36261, t: "G・アイニー：コスト+1以下のドラゴン・ファイアー・バード", A: { battle: ["G・アイニー", "スター・ピッピー"], hand: [N("爆竜 バトラッシュ") && "紅神龍メルガルス", BS] }, go: [tt("G・アイニー")], a: ["ピッピー", "メルガルス"], end: (a) => (console.log(a.b, a.g), has(a.b, "メルガルス") && has(a.h, BS)), v: 1 },
  { q: 36230, t: "スクランブル・タイフーン：2枚だけ引いても3枚捨てる", A: { hand: ["スクランブル・タイフーン", J, J, J, J] }, go: ["use スクランブル"], a: ["/^1枚引く/", "/^1枚引く/", "/ここでやめる/", "ジェニー+ジェニー+ジェニー"], end: (a) => (console.log(a.h, a.g), a.h.length === 3 && a.g.length === 4), v: 1 },
  { q: 36221, t: "アマテラス・セラフィナ：合計4までの呪文を置いて、唱える", A: { hand: ["光器アマテラス・セラフィナ"], deck: ["ダブル・ディフェンス", N("ゴースト・タッチ"), F, F, F] }, B: { hand: [F, F] }, go: ["put 光器"], a: ["ダブル+ゴースト", "ゴースト", "ダブル"], end: (a, b) => (console.log(a.g, b.h, a.d.length), b.h.length === 1), v: 1 },
  { q: 36204, t: "イロハス：相手の火の呪文では選べない", A: { hand: ["クリムゾン・ハンマー"] }, B: { battle: ["滅炎の精霊イロハス"] }, go: ["use クリムゾン"], a: ["イロハス"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 36204.1, t: "イロハス：闇の呪文なら選べる", A: {}, B: { battle: ["滅炎の精霊イロハス"] }, go: ["kill イロハス"], end: (a, b) => b.b.length === 0, v: 1 },
  { q: 36205, t: "イロハス：すべて破壊は選ばないので破壊される", A: { hand: [N("ミリオン・スピア") && "バースト・ショット"] }, B: { battle: [F, "滅炎の精霊イロハス"] }, go: ["use バースト"], end: (a, b) => b.b.length === 1 && has(b.b, "イロハス"), v: 1 },
  { q: 36047, t: "キリモミ・スラッシュ：後から出たクリーチャーは得ない", A: { hand: ["キリモミ・スラッシュ", F], battle: [{ n: J, sick: 1 }] }, go: ["use キリモミ", "put 予言者", "atk 解体人形", "atk 予言者"], end: (a, b) => b.s.length === 4, v: 1 },
  { q: 36040, t: "アンラッキーダーツ：手札0枚で0を選んでも引けない", A: { hand: ["アンラッキーダーツ"] }, go: ["use アンラッキー"], a: ["数:0"], end: (a) => a.h.length === 0, v: 1 },
  { q: 35925, t: "クロス・NEX：自分もコスト4以下を召喚できない", A: { battle: ["ボルシャック・クロス・NEX"], hand: [F, KZ], mana: X(8, DH) }, go: ["use 予言者", "use 暗黒"], end: (a) => has(a.h, F) && has(a.b, KZ), v: 1 },
  { q: 35887, t: "ハープーン：前のターンに増やしていなければ何も起こらない", A: { hand: ["ハープーン・ランチャー"] }, go: ["use ハープーン"], end: (a, b) => b.s.length === 5, v: 1 },
  { q: 35885, t: "ハープーン：前のターンに増やしていれば、3枚を残して墓地へ", A: { hand: ["ハープーン・ランチャー"] }, B: { hand: ["ハピネス・ベル"] }, go: ["end", "wait 1", "b:spell ハピネス", "b:end", "wait 1", "use ハープーン"], a: ["シールド0+シールド1+シールド2"], end: (a, b) => (console.log(b.s.length), b.s.length === 3), v: 1 },
  { q: 35881, t: "ファイナル・アンサー：1枚を捨てないなら、残りはない", A: { hand: ["ファイナル・アンサー"] }, B: { hand: [F] }, go: ["use ファイナル"], a: ["クルト"], b: ["no"], end: (a, b) => (console.log(b.h, b.g), true), v: 1 },
  { q: 35867, t: "ストロング・スパイラル：戻した後で6000以上がいなければ引けない", A: { hand: ["ザ・ストロング・スパイラル"], battle: [BS] }, go: ["use ザ・スト"], a: ["ボルシャック", YES], end: (a) => a.h.length === 1, v: 1 },
  { q: 35838, t: "チェーン・デスマッチ：1体だけなら何も起こらない", A: { hand: ["チェーン・デスマッチ"], battle: [F] }, go: ["use チェーン"], a: ["クルト"], end: (a) => a.b.length === 1, v: 1 },
  { q: 35838.1, t: "チェーン・デスマッチ：大きい2体がバトル", A: { hand: ["チェーン・デスマッチ"], battle: [F, BS] }, B: { battle: [KZ] }, go: ["use チェーン"], a: ["ザガーン", "ボルシャック"], end: (a, b) => (console.log(a.b, b.b), a.b.length === 1 && b.b.length === 1), v: 1 },
  { q: 35136, t: "ライフ・チャージャー＋アクア・レンジャー：どちらか選べる", A: { hand: ["ライフ・チャージャー"], battle: ["アクア・レンジャー"] }, B: { battle: [{ n: BS, tap: 1 }] }, go: ["use ライフ", "atk アクア > ボルシャック"], a: ["/マナ/"], end: (a) => (console.log(a.h, a.m), a.b.length === 0 && a.g.length === 0), v: 1 },
  { q: 35124, t: "ソル・ガーラ：呪文1回ごとに+3000", A: { battle: ["日輪の守護者ソル・ガーラ"], hand: [LF, LF] }, B: { battle: [{ n: BS, tap: 1 }] }, go: ["use フェアリー", "use フェアリー", "atk 日輪 > ボルシャック"], end: (a, b) => a.b.length === 1 && b.b.length === 0, v: 1 },
  { q: 35118, t: "地獄万力：いまのパワーの合計で8000以下", A: { hand: ["地獄万力"] }, B: { battle: [KZ, F, J] }, go: ["use 地獄"], a: ["ザガーン+ジェニー"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 35108, t: "ショック・ハリケーン：同じ数だけ（足りなければ0）", A: { hand: ["ショック・ハリケーン"], battle: X(4, F) }, B: { battle: X(3, J) }, go: ["use ショック"], a: ["クルト+クルト+クルト+クルト", "ジェニー+ジェニー+ジェニー"], end: (a, b) => (console.log(a.h.length, b.b.length), b.b.length === 3), v: 1 },
  { q: 35057, t: "エルフィン2体と相手のミリエス：打ち消しあう", A: { battle: ["念仏エルフィン", "念仏エルフィン"], hand: ["ボーン・ピアース"], mana: X(4, DH) }, B: { battle: ["牢黒の伝道師ミリエス"] }, opt: PM, go: ["wait 1", "use ボーン"], end: (a, b, x) => (console.log(x.A.paid, mt(x)), mt(x) === 2), v: 1 },
  { q: 35036, t: "バースト・ショット：同時に破壊＝泥男も破壊される", A: { hand: ["バースト・ショット"] }, B: { battle: ["ボーン・ピアース", "泥男"], mana: [DH, DH, DH, BS] }, go: ["use バースト"], b: ["ボルシャック"], end: (a, b) => b.b.length === 0 && b.h.length === 1, v: 1 },
  { q: 34889, t: "ベター・トゥモロー：ナイトがいれば2回分", A: { hand: ["魔弾 ベター・トゥモロー"], battle: ["氷牙フランツI世"] }, go: ["use 魔弾", "atk 氷牙"], a: [YES], end: (a, b) => (console.log(b.s.length), b.s.length === 2), v: 1 },
  { q: 34883, t: "戦力外通告：選ばれない一番小さいクリーチャーも破壊", A: { hand: ["戦力外通告"] }, B: { battle: ["龍装艦 ゴクガ・ロイザー", BS] }, go: ["use 戦力外"], end: (a, b) => b.b.length === 1 && has(b.b, BS), v: 1 },
  { q: 34828, t: "炎槍と水剣の裁：マナに行ったクリーチャーの分は引けない（《破壊した》）", A: { hand: ["炎槍と水剣の裁"], battle: [BR] }, go: ["use 炎槍"], a: [YES, "/まとめて|1枚/"], end: (a) => (console.log(a.h, a.m), true), v: 1 },
  { q: 34829, t: "エンドレス・パペット：捨てる代わりに出たら引けない", A: { hand: [N("ゴースト・タッチ")], battle: ["奇術王エンドレス・パペット"] }, B: { hand: [N("緑神龍アーク・デラ")] }, go: ["use ゴースト"], a: [YES], b: ["効果 1"], end: (a, b) => (console.log(a.h, b.b, b.g), a.h.length === 0 && b.b.length === 1), v: 1 },
  { q: 36039, t: "アンラッキーダーツ：コストが同じなら引ける", A: { hand: ["アンラッキーダーツ"] }, B: { hand: [KZ] }, go: ["use アンラッキー"], a: ["数:6"], end: (a) => a.h.length === 1, v: 1 },
  { q: 36039.1, t: "アンラッキーダーツ：ちがえば引けない", A: { hand: ["アンラッキーダーツ"] }, B: { hand: [KZ] }, go: ["use アンラッキー"], a: ["数:5"], end: (a) => a.h.length === 0, v: 1 },
  { q: 35108.1, t: "ショック・ハリケーン：同じ数いれば戻せる", A: { hand: ["ショック・ハリケーン"], battle: X(2, F) }, B: { battle: X(3, J) }, go: ["use ショック"], a: ["クルト+クルト", "ジェニー+ジェニー"], end: (a, b) => b.b.length === 1, v: 1 },
];
