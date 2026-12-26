// 読んだだけだった質問を動かす（10）：選び方と常在の残り
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const PM = { opt: { payMana: true } }, tp = (a) => a.m.filter((n) => n.includes("↷")).length, MG = "堕魔 グリナイブ", DL = "堕魔 ドゥリンリ";
export default [
  { q: 49935, t: "ゴルド＝ゴルドラン：出した側のシールドを2つ（前は1つだけだった）", A: { hand: ["深淵天使 ゴルド＝ゴルドラン"] }, go: ["put 深淵天使"], end: (a, b) => a.s.length === 3 && b.s.length === 5 && a.b.length === 3, v: 1 },
  { q: 46853, t: "偽ナンバーナイン：唱えられないので、真気楼の使用宣言もできない", A: { battle: ["偽Re：の王 ナンバーナイン"], hand: [F, F, AH] }, B: { hand: ["真気楼と誠偽感の決断"] }, go: ["put クルト", "put クルト", "put アクア・ハルカス", "end"], a: ["クルト", "クルト", "ハルカス"], b: [YES], end: (a, b) => has(b.h, "真気楼"), v: 1 },
  { q: 46853, t: "ナンバーナインがいなければ、3体出たターンの終わりに唱えられる", A: { battle: [], hand: [F, F, AH] }, B: { hand: ["真気楼と誠偽感の決断"] }, go: ["put クルト", "put クルト", "put アクア・ハルカス", "end"], a: ["クルト", "クルト", "ハルカス"], b: [YES], end: (a, b) => has(b.g, "真気楼"), v: 1 },
  { q: 39892, t: "ガ・リュザーク：ドゥリンリの解決の後では宣言できない（6つ目が後から置かれた時も、先に宣言していれば使える）", A: { battle: [DL], grave: X(4, DL), hand: ["卍月 ガ・リュザーク 卍／卍・獄・殺"], deck: [DL, F, F] }, go: ["end"], a: ["堕魔 ドゥリンリ", YES, "宣:リュザーク"], end: (a) => (console.log(a.b, a.g.length), has(a.b, "リュザーク")), v: 1 },
  { q: 39128, t: "サイノ・ブサイ：「次の自分のターンのはじめまで破壊されない」は先に消える", A: { battle: [{ n: "兵繰凄の鎖 サイノ・ブサイ" }], grave: ["ステニャンコ"] }, B: { battle: [] }, go: ["atk 兵繰凄", "end", "wait 1", "b:end", "wait 1"], a: ["=サイノ"], end: (a) => (console.log(a.b, a.g), has(a.b, "ステニャンコ") && has(a.g, "サイノ")), v: 1 },
  { q: 33331, t: "バングリッドX7：マナのクリーチャーのキリフダッシュ", A: { battle: ["バングリッドX7", J], mana: ["勝熱英雄 モモキング", ...X(6, "“絶闘乱襲”ブランド")] }, B: { battle: [] }, ...PM, go: ["atk ジェニー"], a: ["/^召喚（火/"], end: (a) => (console.log(a.b, tp(a)), has(a.b, "モモキング") && a.m.length === 6), v: 1 },
  { q: 33275, t: "お清めシャラップ：片方の墓地だけ", A: { hand: [N("お清めシャラップ")], grave: [J, BS], deck: 10 }, B: { grave: [F, AH] }, go: ["spell 闘争類"], end: (a, b) => (console.log(a.g, b.g, a.m, a.d.length, b.d.length), true), v: 1 },
  { q: 32392, t: "ジギー“TND”ボルト：ブレイクする数だけ数字を選べる", A: { battle: ["ジギー“TND”ボルト／雷雲ドワン"] }, B: { shield: [J, BS] }, go: ["atk ジギー"], a: ["数:5"], end: (a, b) => (console.log(b.s, b.h, b.g), b.g.length + b.h.length === 1), v: 1 },
  { q: 31751, t: "煌メク聖戦 絶十：表向きにしてから、置くシールドを選ぶ", A: { hand: ["煌メク聖戦 絶十"], deck: [J, F] }, go: ["put 煌メク"], a: ["シールド2"], end: (a) => (console.log(a.s), a.s.length === 5 && a.d.length === 1), v: 1 },
  { q: 31725, t: "オーロラ・ピカンチ：5枚か0枚", A: { battle: [BS] }, B: { shield: ["オーロラ・ピカンチ"] }, go: ["atk ボルシャック"], b: ["/宣言する/", "ボルシャック", YES], end: (a, b) => (console.log(a.m, b.m.length), true), v: 1 },
  { q: 31679, t: "あたりポンの助：選んだ名前の能力は無視", A: { hand: ["あたりポンの助"] }, B: { battle: ["予言者クルト", N("コッコ・ルピア")] }, go: ["put あたり"], a: ["探:コッコ・ルピア"], end: (a, b) => (console.log(a.b, b.b), true), v: 1 },
  { q: 31670, t: "堕魔 グリギャン：能力で足りた魔導具で、無月の門を使える", A: { battle: [DL], hand: ["堕魔 グリギャン", "卍 デ・スザーク 卍"], grave: [MG], deck: [MG, MG, F, F, F] }, go: ["put 堕魔 グリギャン"], a: ["グリギャン", "宣:スザーク", "/グリギャン|この効果/", YES, "グリギャン+ドゥリンリ", "グリナイブ+グリナイブ"], end: (a) => (console.log(a.b, a.g), has(a.b, "スザーク")), v: 1 },
  { q: 38050, t: "アルティマキャノン：タップしているクリーチャーでは使えない", A: { battle: ["龍装砲 アルティマキャノン", { n: J, tap: 1 }, F] }, go: ["atk 龍装砲"], a: ["クルト"], end: (a, b) => (console.log(b.s.length, a.b), b.s.length === 3), v: 1 },
  { q: 37950, t: "Q.Q.QX.：アクア・ベララーで相手の山札は見られる", A: { battle: [N("Q.Q.QX."), "アクア・ベララー"], hand: [J] }, B: { deck: [BS, F, F] }, go: ["put ジェニー"], a: ["/この効果を処理する/", "/次へ/", "効果 2", YES], end: (a, b) => (console.log(b.d), true), v: 1 },
  { q: 37408, t: "ディス・オルトロス：3文明を持つ1体の上に置ける", A: { battle: ["龍覇 グレンアイラ"], hand: ["豪獣王ディス・オルトロス"] }, go: ["put 豪獣王"], a: ["グレンアイラ"], end: (a) => has(a.b, "豪獣王ディス・オルトロス{龍覇 グレンアイラ}"), v: 1 },
  { q: 36566, t: "ライオネル：中を見ないで、ブレイクするかを決める", A: { hand: ["「俺」の頂 ライオネル"] }, go: ["sum 「俺」"], b: ["相:シールド1"], a: [YES, "no"], end: (a) => (console.log(a.s.length, a.h.length), a.s.length === 5 && a.h.length === 1), v: 1 },
  { q: 45512, t: "水晶設計図：無色だけ", A: { hand: ["水晶設計図"], deck: ["神聖鬼 デトロイト・テクノ", J, F, F, F] }, go: ["spell 水晶"], a: ["デトロイト"], end: (a) => has(a.h, "デトロイト"), v: 1 },
  { q: 40873, t: "極楽鳥：マナのようにタップして払える", A: { battle: ["極楽鳥"], hand: [J], mana: [F] }, ...PM, go: ["use ジェニー"], end: (a) => (console.log(a.b, a.m), true), v: 1 },
  { q: 31584, t: "佐助の超人：墓地がなければ何も起こらない", A: { hand: ["怒流牙 佐助の超人", "天災 デドダム"], deck: [F, F] }, go: ["put 怒流牙"], a: ["怒流牙", "デドダム"], end: (a) => a.m.length === 1 && a.h.length === 1, v: 1 },
  { q: 33263, t: "グリナイブ：ウルトラ・セイバーで1体残せる", A: { battle: [MG, DL], hand: [] }, go: [fx("A", [P("battle", "hand", CR, { cond: "クリーチャー" })])], a: ["ドゥリンリ", "/グリナイブ|破壊/"], end: (a) => (console.log(a.b, a.g, a.h), has(a.b, "ドゥリンリ") && has(a.g, "グリナイブ")), v: 1 },
  { q: 47924, t: "ドギラゴン王道など：同名のドリームがいれば出せない", A: { battle: ["王闘竜皇 ボルシャック・ドラゴン"], hand: ["王闘竜皇 ボルシャック・ドラゴン"] }, go: ["use 王闘竜皇"], end: (a) => a.b.length === 1 && a.h.length === 1, v: 1 },
];
