// 残り：コストと使い方（1）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", ST = "スパイラル・ゲート", MI = "雷鳴の守護者ミスト・リエス", PM = { payMana: true }, AQ = N("アクア少年"), fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const die = (n, p = "A") => fx(p, [P("battle", "grave", { name: n })]);
const paid = (x) => (x.A.paid || []).slice(-1)[0], mt = (x, p = "A") => { const s = x[p].st(); return s.z.mana.filter((i) => s.cards[i].tap).length; };
export default [
  { q: 38046, t: "もう一本：ほかのクリーチャーの能力は2度にならない", A: { hand: [N("もう一本"), F], battle: [MI] }, go: ["spell 凶鬼90", "put 予言者"], a: [YES, YES], end: (a) => a.h.length === 1, v: 1 },
  { q: 38009, t: "グラービエ：ゴクガ・ロイザーで同じ呪文を2回＝2枚", A: { battle: [N("満開軍艦"), N("ゴクガ・ロ")], hand: [LF] }, go: ["use フェアリー", "atk 満開"], a: [YES], end: (a, b) => a.m.length === 2 && b.s.length === 3, v: 1 },
  { q: 37921, t: "ワイルド・サファリ：多色1枚で2マナ", A: { battle: ["大革命のD ワイルド・サファリ・チャンネル"], hand: ["パーロックの宝物庫".length ? LF : ""], mana: ["魔弾 ベター・トゥモロー"] }, opt: PM, go: ["use フェアリー"], end: (a, b, x) => (console.log(a.m, mt(x)), a.m.length === 2 && mt(x) === 1), v: 1 },
  { q: 37919, t: "ベイBジャック：自然の1マナとしてタップ", A: { battle: ["ベイB ジャック"], hand: [LF], mana: [LF] }, opt: PM, go: ["use フェアリー"], a: [YES], end: (a, b, x) => (console.log(a.m, a.b), true), v: 1 },
  { q: 37881, t: "ブラッドギア：闇か火の1体目だけ", A: { battle: [N("虹彩奪取 ブラッドギア")], hand: [N("暗黒の騎士ザ"), "爆鏡 チッタ"], mana: [...X(4, DH), ...X(3, "爆鏡 チッタ")] }, opt: PM, go: ["use 暗黒", "use 爆鏡"], a: ["コストを1少なく"], end: (a, b, x) => (console.log(x.A.paid, mt(x)), mt(x) === 6), v: 1 },
  { q: 37847, t: "龍帝の紋章：火/自然の1枚で破壊してからマナへ", A: { hand: ["龍帝の紋章"], deck: ["ボルシャック・ドリーム・ドラゴン" , AQ, F] }, B: { battle: [J] }, go: ["spell 龍帝"], a: ["ジェニー"], end: (a, b) => (console.log(a.m, a.g, a.h, b.b), true), v: 1 },
  { q: 37600, t: "G・ゼロ：コストが多くなっていても0で召喚", A: { hand: ["暴龍警報"], battle: ["龍覇 グレンモルト"] }, B: { battle: ["封魔聖者シャックル・アーマ"] }, opt: PM, go: ["use 暴龍"], end: (a, b, x) => (console.log(a.h, a.g), a.h.length === 0), v: 1 },
  { q: 37522, t: "マクシミリアン王：ナイト・マジックをさらにもう1回＝3回", A: { battle: ["氷牙の魔筆マクシミリアン王"], hand: ["魔弾 パンダフル・ライフ"] }, go: ["spell 魔弾"], a: [YES, YES, YES], end: (a) => (console.log(a.m.length), a.m.length === 3), v: 1 },
  { q: 37308, t: "クリティカル・ブレード：光ブロッカーもブロッカー", A: { hand: ["クリティカル・ブレード"] }, B: { battle: ["邪獄ギリアム"] }, go: ["spell クリティカル"], a: ["ギリアム"], end: (a, b) => b.b.length === 0, v: 1 },
  { q: 37258, t: "ライトデュエルがお互いの場：どちらも勝つ＝どちらも残る", A: { battle: [F, "精霊龍 ライトデュエル"] }, B: { battle: [{ n: MI, tap: 1 }, "精霊龍 ライトデュエル"] }, go: ["atk 予言者 > ミスト"], end: (a, b) => a.b.length === 2 && b.b.length === 2, v: 1 },
  { q: 37255, t: "X-girls：印刷されたパワーだけを見る", A: { battle: ["雪精 X-girls", F], hand: [N("双月怪鳥") && "ベイB ジャック", N("大樹王")], mana: X(8, LF) }, opt: PM, go: ["use ベイB"], end: (a, b, x) => (console.log(x.A.paid, mt(x)), true), v: 1 },
  { q: 37184, t: "滅殺の咆哮：後でマナのドラゴンが増えても変わらない", A: { hand: ["龍秘陣 滅殺の咆哮", BS], mana: [BS] }, B: { battle: [BS] }, go: ["spell 龍秘陣", fx("A", [P("hand", "mana")])], a: ["ボルシャック"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 37144, t: "ガリレオ：先に呪文を唱えていたら軽くならない", A: { hand: [LF, "アクア大尉 ガリレオ・ガリレイ", N("サイバー・ブレイン")], mana: [...X(12, AQ), ...X(3, LF)] }, opt: PM, go: ["use フェアリー", "use アクア大尉", "use サイバー"], a: ["no"], end: (a, b, x) => (console.log(x.A.paid), paid(x) === 4 || paid(x) == null), v: 1 },
  { q: 37143, t: "ガリレオ2体：最大6少なくなる", A: { battle: ["アクア大尉 ガリレオ・ガリレイ", "アクア大尉 ガリレオ・ガリレイ"], hand: ["ホーガン・ブラスター", "パーロックの宝物庫"], mana: X(7, AQ) }, opt: PM, go: ["use パーロック"], a: ["ガリレオ+ガリレオ"], end: (a, b, x) => (console.log(x.A.paid, mt(x)), mt(x) === 1), v: 1 },
  { q: 37129, t: "チュレンテンホウ：チャージャーはマナに行くので、もう一度唱えられない", A: { battle: ["術英雄 チュレンテンホウ"], hand: ["ディザスター・チャージャー"], mana: X(7, AQ), deck: X(10, BS) }, go: ["use ディザ"], a: [YES, YES], end: (a) => (console.log(a.m.length, a.g, a.h.length), a.m.length === 8), v: 1 },
  { q: 37123, t: "ライオネル：手札にある間はブロッカーでない", A: { hand: ["ヘブンズ・ゲート", N("獅子頂龍")], shield: 0 }, go: ["spell ヘブンズ"], a: ["獅子頂龍"], end: (a) => a.b.length === 0, v: 1 },
  { q: 37120, t: "キリコ3：1枚目でシャッフルしても、残り2枚は唱えられる", A: { hand: [N("キリコ3")], battle: [N("龍素記号Pu")], deck: [N("ディメンジョン・ゲート"), LF, LF, F, F, F, F] }, go: ["put 甲型"], a: ["龍素", YES, YES, YES, YES], end: (a) => (console.log(a.m.length, a.g, a.h, a.d.length), a.m.length === 2), v: 1 },
  { q: 37117, t: "キリコ3＋相手のデル・フィン：唱えられない3枚は山札の上へ", A: { hand: [N("キリコ3")], battle: [N("龍素記号Pu")], deck: [LF, ST, DH, F, F, F, F] }, B: { battle: ["光神龍スペル・デル・フィン"] }, go: ["put 甲型"], a: ["龍素"], end: (a) => (console.log(a.d, a.g), a.d.length === 7 && a.d.slice(0, 3).every((n) => n !== F)), v: 1 },
  { q: 37093, t: "フィボナッチ：唱えた数だけ+4000", A: { battle: [N("龍素記号Pu")], hand: [LF, LF] }, B: { battle: [{ n: N("暗黒の騎士ザ"), tap: 1 }] }, go: ["use フェアリー", "atk 龍素 > 暗黒"], end: (a, b) => a.b.length === 1 && b.b.length === 0, v: 1 },
  { q: 37081, t: "野生設計図：コストは印刷された数字", A: { hand: ["野生設計図"], battle: [N("スター・ピッピー")], deck: [BS, N("暗黒の騎士ザ"), F, F] }, go: ["spell 野生"], a: ["ボルシャック+クルト"], end: (a) => a.h.length === 2, v: 1 },
  { q: 37061, t: "スペルサイクリカ：自分を出した呪文も、もう墓地にある", A: { hand: ["ホーガン・ブラスター"], deck: X(8, "龍素記号Sr スペルサイクリカ") }, go: ["spell ホーガン"], a: ["サイクリカ", "ホーガン", "no"], end: (a) => (console.log(a.b.length, a.h), has(a.h, "ホーガン")), v: 1 },
  { q: 37046, t: "マジックマ・ショー：セイバーで残っても4枚引く", A: { hand: ["瀧のマジックマ・ショー"], battle: ["光器パーフェクト・マドンナ"] }, go: ["spell 瀧の"], a: ["マドンナ"], end: (a) => a.h.length === 4 && a.b.length === 1, v: 1 },
  { q: 37042, t: "スター・ピッピー：光/火なら2少なく", A: { battle: [N("スター・ピッピー")], hand: [N("スター・ピッピー")], mana: [F, F, BS, BS] }, opt: PM, go: ["use スター"], a: ["コストを1少なく+コストを1少なく"], end: (a, b, x) => (console.log(x.A.paid, mt(x)), mt(x) === 2), v: 1 },
  { q: 37036, t: "シャックル・アーマ2体：自分は2少なく", A: { battle: ["封魔聖者シャックル・アーマ", "封魔聖者シャックル・アーマ"], hand: [DH], mana: X(6, DH) }, B: { battle: [J] }, opt: PM, go: ["use デーモン"], a: ["コストを1少なく+コストを1少なく", "ジェニー"], end: (a, b, x) => mt(x) === 4, v: 1 },
  { q: 37036.1, t: "シャックル・アーマ2体：相手は2多く", A: { hand: [LF], mana: X(4, LF) }, B: { battle: ["封魔聖者シャックル・アーマ", "封魔聖者シャックル・アーマ"] }, opt: PM, go: ["wait 1", "use フェアリー"], end: (a, b, x) => mt(x) === 4, v: 1 },
  { q: 37161, t: "アイラ：自分のコスト1も破壊", A: { hand: [N("開眼爆剣")], battle: ["ホップ・チュリス"] }, go: ["put 開眼"], end: (a) => (console.log(a.b), no(a.b, "ホップ")), v: 1 },
  { q: 37157, t: "バトライ・フィンガー：相手がいなくても唱えられる", A: { hand: [N("バトライ・フィンガー")], battle: [F] }, go: ["use 必殺"], a: ["クルト"], end: (a) => a.g.length === 1, v: 1 },
  { q: 38040, t: "ウォズレックでチャージャーを唱えたら、マナへ行く", A: { hand: [N("サイバー・K・ウォズ")], grave: ["ダッシュ・チャージャー"], deck: X(6, BS) }, go: ["put サイバー"], a: ["自分の墓地から2枚", "チャージャー"], end: (a) => (console.log(a.m, a.d.length), a.m.length === 1), v: 1 },
  { q: 38009.1, t: "ブレイン×ブレイン：S能力でもう一度唱える", A: { battle: [F, J] }, B: { shield: ["ブレイン×ブレイン"] }, go: ["atk 予言者"], b: ["/宣言する/", "クルト", YES, "ジェニー"], end: (a, b) => a.b.length === 0 && has(b.g, "ブレイン"), v: 1 },
  { q: 38009.2, t: "終の鬼術 死刀露：もう一度唱えるのは1回だけ", A: { hand: ["終の鬼術 死刀露"], shield: 2 }, B: { shield: 2 }, go: ["use 終の鬼術"], a: [YES, "=/^する$/"], end: (a, b, x) => a.g.length === 1 && x.A.st().castT.n === 2, v: 1 },
];
