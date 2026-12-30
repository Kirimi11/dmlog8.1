// 12-30：S・トリガー・プラスは、宣言した時までに2つ以上ブレイクされていたかで決まる（公式Q&A 43058、総合ルール 112.3a）
import { F } from "./lib.mjs";
const has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length >= k;
const ER = "宇宙妖精エリンギ", J = "解体人形ジェニー", BS = "ボルシャック・ドラゴン", GA = "“襲斗”戦車 ガランガ", AB = "アビスベル＝覇統＝ジャシン帝", XH = "死神XENARCH・ハンド", CB = "凶戦士ブレイズ・クロー";
const tapped = (x, P, n) => { const i = x.find(P, n), c = P.st().cards[i]; return !!(c && c.tap); };
const base = (cpu) => ({ cpu, A: { battle: [CB, GA, J] }, B: { battle: [AB], shield: [ER, F, F] }, go: ["atk " + CB, "wait 3"], b: ["ガランガ"] });
export default [
  { q: 1, t: "1つ目のブレイクで宣言したエリンギは、出た後に2つ目がブレイクされても、プラスはつかない", ...base(false), end: (a, b, x) => has(b.b, ER) && b.s.length === 1 && has(a.g, "ガランガ") && !tapped(x, x.A, J), v: 1 },
  { q: 2, t: "2つ同時にブレイクされていれば、プラスがつく", A: { battle: [BS, J] }, B: { shield: [ER, F, F] }, go: ["atk " + BS, "wait 3"], end: (a, b, x) => has(b.b, ER) && b.s.length === 1 && tapped(x, x.A, J), v: 1 },
  { q: 3, t: "前の攻撃で1つブレイクされていれば、次の1つでプラスがつく", A: { battle: [CB, "無頼勇騎ゴンタ", J] }, B: { shield: [F, ER, F] }, go: ["atk " + CB, "wait 3", "atk ゴンタ", "wait 3"], end: (a, b, x) => has(b.b, ER) && b.s.length === 1 && tapped(x, x.A, J), v: 1 },
  { q: 4, t: "ゼナーク・ハンド：1つ目のブレイクなら、このターンに出たクリーチャーは残る", A: { battle: [CB, GA], hand: [J] }, B: { shield: [XH, F, F] }, go: ["put " + J, "atk " + CB, "wait 3"], b: ["ガランガ"], end: (a, b) => has(a.b, "ジェニー") && has(a.g, "ガランガ") && b.s.length === 1, v: 1 },
  // 進化元にできるカードがない NEO を効果で出す時は、進化するかを聞かない（12-30）
  { q: 5, t: "効果で出すNEO：重ねられるクリーチャーがいなければ、聞かずにそのまま出す", A: { battle: ["ばにーら"], hand: ["宣凶皇エール・モーレ"] }, B: { battle: ["ばにーら"] }, go: ["put 宣凶皇", "wait 2"], end: (a, b) => has(a.b, "エール・モーレ") && has(b.b, "↷ばにーら"), v: 1 },
  { q: 6, t: "効果で出すNEO：重ねられるクリーチャーがいれば、進化できる", A: { battle: ["予言者テロン"], hand: ["宣凶皇エール・モーレ"] }, B: { battle: ["ばにーら"] }, go: ["put 宣凶皇", "wait 2"], a: ["テロン"], end: (a) => a.b.length === 1 && has(a.b, "エール・モーレ"), v: 1 },
];
