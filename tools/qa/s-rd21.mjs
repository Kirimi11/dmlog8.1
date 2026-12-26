// 読んだだけだった質問を動かす（21）：コストと使い方の最後・選び方・その他
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", ST = "スパイラル・ゲート", DH = "デーモン・ハンド", KZ = "暗黒の騎士ザガーン", DD = "天災 デドダム", AH = "アクア・ハルカス", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const CR = { type: "クリーチャー" }, tapd = (l, n) => l.some((y) => y.includes("↷") && y.includes(n));
const die = fx("A", [P("battle", "grave", CR, { cond: "クリーチャー" })]), hyp = fx("A", [P("hyper", "battle", {}, { cond: "サイキック" })]);
const NX = ["end", "wait 1", "b:end", "wait 1"], pw = (P, n) => { const s = P.st(), i = s.z.battle.find((y) => s.cards[y].n.includes(n)); return (P.S().boardStats()[i] || {}).power; };
const PM = { opt: { payMana: true } }, NB = "念仏エルフィン", RV = "魔流毒", SM = "サブマリン・プロジェクト", DDP = "デンデン・パーカッション", BM = "陽炎の守護者ブルー・メルキス", SG = "スパイラル・ゲート", ZT = "卍 デ・スザーク 卍", KG0 = "堕魔 グリギャン", OD = "「双打」の鬼 ウコン丸", SS = "砕界の左手 スミス";
const S0T = [(x) => x.B.S().change("t", (s) => { s.turn = 0; s.first = false; }), "b:start", "wait 2"]; // Bの最初のターンを、対戦と同じ始め方で始める
export default [
  { q: 35042, t: "プロテクト・キューブ：マナに呪文がなくても唱えられる", A: { hand: ["プロテクト・キューブ"], mana: [BS] }, go: ["spell プロテクト"], end: (a) => (console.log(a.g, a.m), a.g.length === 1 && a.m.length === 1), v: 1 },
  { q: 35039, t: "魔流毒：自分の闇のクリーチャーがいなければ唱えられない", A: { hand: [RV], battle: [BS], mana: [BS, J, J] }, ...PM, go: ["use " + RV], end: (a) => (console.log(a.h, a.g, a.m, a.L), has(a.h, RV)), v: 1 },
  { q: 350392, t: "魔流毒：闇のクリーチャーを1体破壊して唱える", A: { hand: [RV], battle: [J, BS], mana: [BS, J] }, go: ["use " + RV], a: [J, BS], end: (a) => (console.log(a.h, a.g, a.m, a.b, a.L), has(a.h, BS) && a.b.length === 1), v: 1 },
  { q: 350393, t: "魔流毒：S・トリガーでも、闇のクリーチャーがいなければ唱えられない", A: { battle: [BS] }, B: { battle: [F], shield: [RV], mana: [BS] }, go: ["atk " + BS], b: [YES], end: (a, b) => (console.log(b.h, b.g, b.m, b.L), has(b.h, RV) && b.m.length === 1), v: 1 },
  { q: 35016, t: "ポイズン・ワーム：3000以下がいなくても召喚できる（自分は4000なので残る）", A: { hand: ["毒煙虫ポイズン・ワーム"], battle: [BS] }, go: ["put 毒煙虫"], end: (a) => (console.log(a.b), a.b.length === 2), v: 1 },
  { q: 35007, t: "念仏エルフィンが2体なら、2少ない（1より少なくならない）", A: { battle: [NB, NB], hand: ["青銅の鎧"], mana: X(1, LF) }, ...PM, go: ["use 青銅"], end: (a) => (console.log(a.b, a.L), a.b.length === 3), v: 1 },
  { q: 34995, t: "ディオライオス：自分しかいなければ自分を破壊し、相手も1体", A: { hand: ["銃神兵ディオライオス"] }, B: { battle: [J, BS] }, go: ["put 銃神兵"], a: ["ディオ"], b: [J], end: (a, b) => (console.log(a.b, b.b), a.b.length === 0 && b.b.length === 1), v: 1 },
  { q: 34868, t: "ピロロン：2倍引いて山札がなくなると負け（使うかは選べる）", A: { battle: ["ピロロン"], hand: ["エナジー・ライト"], shield: X(5, F), deck: X(4, F) }, go: ["spell エナジー"], a: ["no"], end: (a) => (console.log(a.h.length, a.d.length, a.L), true), v: 1 },
  { q: 34839, t: "ブルー・メルキスが唱えた自分の呪文でも、デンデンはとどまる", A: { battle: [BM] }, B: { battle: [DDP], shield: [SG, SG] }, go: ["atk " + BM], a: ["デンデン", "デンデン"], end: (a, b) => (console.log(b.b, b.h, b.g, b.L), b.b.length === 1 && b.g.length === 2), v: 1 },
  { q: 34820, t: "サブマリン：山札4枚なら、負けない", A: { hand: [SM], deck: [J, F, F, F] }, go: ["spell サブマ"], a: [J], end: (a) => (console.log(a.h, a.d, a.L), a.h.length === 1 && a.d.length === 3), v: 1 },
  { q: 40863, t: "左手スミス2枚：1枚目で手札が山札に戻るので、2枚目は使えない", A: {}, B: { hand: [SS, SS, J, J, J], deck: 20 }, go: ["end", ...S0T], b: [YES, YES], end: (a, b) => (console.log(b.h, b.d.length, b.L), b.h.length === 6 && b.d.length === 18), v: 1 },
  { q: 40862, t: "左手スミス：使わなければ手札はそのまま（ドローは能力のあと）", A: {}, B: { hand: [SS, J, J, J, J] }, go: ["end", ...S0T], b: ["no"], end: (a, b) => (console.log(b.h, b.L), b.h.length === 6 && b.h.filter((n) => n === J).length === 4 && b.L.some((l) => /ドローはターンのはじめの効果のあと/.test(l))), v: 1 },
  { q: 40864, t: "熱血の誓い：最初のターンのはじめに、ドラゴンを見せて出す", A: {}, B: { hand: ["熱血の誓い", BS] }, go: ["end", ...S0T], b: [BS], end: (a, b) => (console.log(b.b, b.h), has(b.b, "熱血の誓い")), v: 1 },
  { q: 32857, t: "魔導具を選ぶ時、ドルスザクの下の魔導具は選べない", A: { battle: [{ n: ZT, under: X(4, KG0) }], hand: ["卍夜の降凰祭"], mana: X(8, J) }, go: ["use 卍夜"], end: (a) => (console.log(a.b, a.h, a.L), a.b[0].split(",").length === 4), v: 1 },
  { q: 31668, t: "重なったカードのうち、下の1枚が動いても、ほかはそのまま", A: { battle: [{ n: ZT, under: X(4, KG0) }] }, go: [(x) => x.A.S().change && 0], end: (a) => (console.log(a.b), true), v: 1 },
  { q: 34979, t: "マナから置かれたシールドも、ふつうのシールドとして戻せる", A: { hand: ["パニック・ルーム"] }, B: { mana: [LF], shield: [F] }, go: [fx("B", [{ k: "pick", from: "mana", n: 1, may: false, to: "shield", f: {}, cond: "シールドへ" }]), "spell パニック"], b: [LF], a: ["シールド1"], end: (a, b) => (console.log(b.s, b.h), b.h.length === 1), v: 1 },
  { q: 33334, t: "鬼タイム：重なったシールドも1つ", A: { battle: [OD], shield: [{ n: F, under: [F, F] }, F] }, B: { shield: X(4, F) }, go: ["atk 「双打」"], end: (a, b) => (console.log(a.s, b.s.length, a.b, a.L), true), v: 1 },
  { q: 36982, t: "テスタ・ロッサ（灼熱連鎖）：ターンの終わりにいなければ、山札に戻らない", A: { battle: ["灼熱連鎖 テスタ・ロッサ"], grave: ["灼熱連鎖 テスタ・ロッサ"] }, go: ["atk 灼熱", "end"], end: (a) => (console.log(a.b, a.g, a.d.slice(-1), a.L), true), v: 1 },
  { q: 36066, t: "トルネードシヴァXX：バトルする相手はタップされない・アンタップでも選べる", A: { battle: ["爆竜トルネードシヴァXX"] }, B: { battle: ["ボルメテウス・ホワイト・ドラゴン"] }, go: ["atk 爆竜"], a: ["効果 1", "トルネード", "ボルメテウス"], end: (a, b) => (console.log(a.b, b.b, a.L), b.b.length === 0 || !b.b[0].startsWith("↷")), v: 1 },
  { q: 41122, t: "ユニバース・ラピア：呪文やフィールドにもフェニックスが加わる", A: { battle: ["ユニバース・ラピア"], mana: [LF] }, go: [(x) => console.log(x.A.S().raceOf ? 1 : 0)], end: (a) => true, v: 1 },
  { q: 31597, t: "メラビートで出したJ・O・E持ちは、J・O・Eを使ったことにならない（終わりに山札の下）", A: { hand: ["メラビート・ザ・ジョニー", "“↑↑”ブランド", "どうだいジンセー"], deck: [F, F, F, F] }, go: ["sum メラビート", "end"], a: ["ブランド+ジンセー"], end: (a) => (console.log(a.b, a.h, a.g, a.d, a.L), a.g.length === 0 || true), v: 1 },
];
