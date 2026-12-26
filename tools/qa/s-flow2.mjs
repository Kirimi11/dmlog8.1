// 攻撃の流れ（2）：アクロスラピュタズの入れ替え・同じ名前のカード・誘発の順番・CPU
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", AG = "アクア・ガード", BR = "青銅の鎧", YES = "/^する$/", DH = "デーモン・ハンド", AC = "十四番龍 アクロスラピュタズ Par青天井";
export default [
  { q: 47478, t: "アクロス：相手のコスト6と、相手のマナのジェニーを、使う側が選んで入れ替える（出た時も使える）", A: { battle: [AC], hand: [F, F] }, B: { battle: [DR], mana: [F, J, DH] }, go: ["atk 十四番龍"], a: ["効果 1", DR, J], end: (a, b) => has(b.b, J) && no(b.b, DR) && has(b.m, DR) && b.m.length === 3 && a.h.length === 1, v: 1 },
  { q: 46602, t: "アクロス：マナのタップしているクリーチャーは、アンタップで出る", A: { battle: [AC] }, B: { battle: [DR], mana: [{ n: BR, tap: 1 }] }, go: ["atk 十四番龍"], a: ["効果 1", DR, BR], end: (a, b) => b.b[0] === BR && has(b.m, DR), v: 1 },
  { q: 46817, t: "アクロス：相手のマナが離れない（自分のアプル）なら、何も起きない", A: { battle: [AC, "若き大長老 アプル"] }, B: { battle: [DR], mana: [BR] }, go: ["atk 十四番龍"], a: ["効果 1", DR, BR], end: (a, b) => has(b.b, DR) && has(b.m, BR), v: 1 },
  { q: 46601, t: "アクロス：自分のエレメントも入れ替えられる。多色はタップしてマナへ", A: { battle: [AC, "電脳の海を彷徨うエレキギター", "フェアリー・ギフト"].slice(0, 1).concat(["熊田すず＜わらわは天才！＞"]), mana: [F, DH] }, go: ["atk 十四番龍"], a: ["効果 2", "熊田すず", F], end: (a, b) => has(a.b, F) && a.m.some((n) => n.includes("熊田すず")), v: 1 },
  { q: 95056, t: "同じ名前が2体いて、攻撃されていない方が離れても、攻撃は続く", A: { battle: ["ニコル・ボーラス"] }, B: { battle: [{ n: J, tap: 1 }, { n: J, tap: 1 }, AG] }, go: ["atk ニコル > ジェニー"], end: (a, b) => b.b.length <= 2 && b.s.length === 5, v: 1 },
];
