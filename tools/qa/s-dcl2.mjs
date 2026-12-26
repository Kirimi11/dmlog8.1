// 12-26 release-1226b：宣言の画面と「攻撃の流れ」（attack-flow.md の「宣言の担当へ」）を合わせた後の場面
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", HM = "光牙忍ハヤブサマル", M = X(5, "予言者リク");
export default [
  { q: 95056, t: "攻撃先が離れて攻撃が終わった後は、ニンジャ・ストライクを宣言できない", A: { battle: ["ニコル・ボーラス"] }, B: { battle: [{ n: J, tap: 1 }], hand: [HM], mana: M }, go: ["atk ニコル > ジェニー"], b: ["宣:ハヤブサマル"], end: (a, b, x) => has(b.h, HM) && no(b.b, HM) && b.s.length === 5 },
  { q: 39662, t: "その攻撃の途中で引いたシノビは、もう宣言できない", A: { battle: [J] }, B: { battle: ["鎧冑 アナリス-2"], deck: [HM, ...X(8, "予言者クルト")], mana: M }, go: ["atk ジェニー"], b: ["/^する$/", "宣:ハヤブサマル"], end: (a, b) => has(b.h, HM) && no(b.b, HM) && b.s.length === 4 },
  { q: 46953, t: "ウラ・ニンジャ・ストライクは、次の攻撃ならもう1度使える", A: { battle: [J, "ボルシャック・ドラゴン", "ボルシャック・ドラゴン"] }, B: { hand: X(2, "走る混沌 マキビシマントラ"), mana: X(8, J) }, go: ["atk ジェニー", "atk ドラゴン"], b: ["宣:マキビシ", "宣:マキビシ", "次", "宣:マキビシ"], end: (a, b) => has(b.b, "マキビシ", 2) },
];
