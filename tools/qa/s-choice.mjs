// 12-28：CPU の、効果の中の選択（強化のスイッチ choice・src/cpuChoice.js）。《地龍神の魔陣》で、手札とマナのどちらに置くか・どれを選ぶか
const X = (n, x) => Array(n).fill(x), MJ = "地龍神の魔陣", BR = "青銅の鎧";
const on = ({ B, A }, f) => { for (const P of [A, B]) for (const w of [P.w, P.w.top].filter(Boolean)) w.__dmlogFlags = f; };
const n = (l, s) => l.filter((x) => x.includes(s)).length;
const cpuTurn = async ({ A, B, T }) => { A.S().endTurn(); await T.run(5); await T.run(200, () => A.S().vsTurn === "me" && !B.fx()); await T.run(3); };
const RAMP = { hand: [MJ, "5月", "さくらいおん", "きりんご"], mana: [MJ, BR], deck: ["おやすみブク郎", "きのこあら", "ガイアクロウ・ワスプ", "イチゴッチ・タンク／レッツ・ゴイチゴ", ...X(16, BR)] };
const LATE = { hand: [MJ], mana: [MJ, ...X(8, BR)], deck: [MJ, "5月", "きのこあら", "おやすみブク郎", ...X(16, BR)] };
export default [
  { q: 1, t: "CPU：手札に重いカードが多い2ターン目は、《地龍神の魔陣》の1枚をマナゾーンに置く（4枚目）", cpu: true, pre: (T) => on(T, { choice: 1 }), A: { shield: 5 }, B: RAMP, go: [cpuTurn], end: (a, b) => n(b.g, "魔陣") === 1 && b.m.length === 4 },
  { q: 2, t: "CPU：マナが十分で手札がない時は、手札に加える", cpu: true, pre: (T) => on(T, { choice: 1 }), A: { shield: 5 }, B: LATE, go: [cpuTurn], end: (a, b) => n(b.g, "魔陣") >= 1 && b.m.length <= 10 },
  { q: 3, t: "スイッチが切なら、今までと同じ（いつも手札）", cpu: true, pre: (T) => on(T, {}), A: { shield: 5 }, B: RAMP, go: [cpuTurn], end: (a, b) => n(b.g, "魔陣") === 1 && b.m.length === 3 },
];
