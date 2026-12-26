// 12-26：バトルの前に聞く「〜してもよい」。答えを待ってから、1回だけ使う（攻撃した側・攻撃された側・効果のバトル）
const DR = "ボルシャック・ドラゴン", J = "解体人形ジェニー", F = "予言者クルト", G = "青銅の鎧", X = (n, c) => Array(n).fill(c), has = (z, n) => z.some((y) => y.includes(n)), no = (z, n) => !has(z, n);
const ask = (side, v) => (T) => { for (const P of [T.A, T.B]) { P.asks = []; P.w.__dmAsk = (q) => { P.asks.push(q); return new Promise((r) => P.w.setTimeout(() => r(P.k === side ? v : false), 700)); }; } };
const n1 = (P, r) => P.asks.filter((q) => r.test(q)).length === 1, cnt = (P, r) => P.S().hist.entries.filter((e) => r.test(e.label)).length;
export default [
  { q: 1, t: "MOTORS：攻撃した側が使う（1回だけ引いて捨てる）", A: { battle: [J, "ワンダーチューン・MOTORS"], hand: [], deck: X(10, G) }, B: { battle: [{ n: DR, tap: 1 }] }, pre: ask("a", true), go: ["atk ジェニー > ドラゴン"], a: [], end: (a, b, x) => n1(x.A, /MOTORS/) && cnt(x.A, /MOTORS》の能力/) === 1 && no(a.b, "ジェニー") && no(b.b, "ドラゴン") },
  { q: 2, t: "MOTORS：使わない", A: { battle: [J, "ワンダーチューン・MOTORS"], hand: [], deck: X(10, G) }, B: { battle: [{ n: DR, tap: 1 }] }, pre: ask("a", false), go: ["atk ジェニー > ドラゴン"], a: [], end: (a, b, x) => n1(x.A, /MOTORS/) && cnt(x.A, /MOTORS》の能力/) === 0 && no(a.b, "ジェニー") && has(b.b, "ドラゴン") },
  { q: 3, t: "MOTORS：攻撃された側が使う", A: { battle: [DR] }, B: { battle: [{ n: J, tap: 1 }, "ワンダーチューン・MOTORS"], hand: [], deck: X(10, G) }, pre: ask("b", true), go: ["atk ドラゴン > ジェニー"], end: (a, b, x) => n1(x.B, /MOTORS/) && cnt(x.B, /MOTORS》の能力/) === 1 },
  { q: 4, t: "安土の超人：かわりにタップしてバトルする", A: { battle: [DR] }, B: { battle: [{ n: J, tap: 1 }, "安土の超人"] }, pre: ask("b", true), go: ["atk ドラゴン > ジェニー"], end: (a, b, x) => n1(x.B, /安土の超人/) && has(b.b, "ジェニー") },
  { q: 5, t: "安土の超人：使わない", A: { battle: [DR] }, B: { battle: [{ n: J, tap: 1 }, "安土の超人"] }, pre: ask("b", false), go: ["atk ドラゴン > ジェニー"], end: (a, b, x) => n1(x.B, /安土の超人/) && no(b.b, "ジェニー") && has(b.b, "安土") },
  { q: 6, t: "ケーキ・カット：シールドを墓地に置いて勝つ", A: { battle: ["凶導の堕天ケーキ・カット"], shield: 3 }, B: { battle: [{ n: "黒神龍ギランド", tap: 1 }] }, pre: ask("a", true), go: ["atk ケーキ > ギランド"], end: (a, b, x) => x.A.asks.length === 1 && a.s.length === 2 && has(a.b, "ケーキ") },
  { q: 7, t: "ケーキ・カット：使わない", A: { battle: ["凶導の堕天ケーキ・カット"], shield: 3 }, B: { battle: [{ n: "黒神龍ギランド", tap: 1 }] }, pre: ask("a", false), go: ["atk ケーキ > ギランド"], end: (a, b, x) => x.A.asks.length === 1 && a.s.length === 3 },
  { q: 8, t: "MOTORS：効果のバトル。使うかを聞いてから1回だけ使う", A: { battle: ["ワンダーチューン・MOTORS"], hand: ["U・S・A・MAGIC"], deck: X(10, G) }, B: { battle: [J] }, pre: ask("a", true), go: ["put U・S・A・MAGIC"], a: [J], end: (a, b, x) => cnt(x.A, /MOTORS》の能力/) === 1 && no(b.b, "ジェニー") },
  { q: 9, t: "MOTORS：効果のバトルで使わない", A: { battle: ["ワンダーチューン・MOTORS"], hand: ["U・S・A・MAGIC"], deck: X(10, G) }, B: { battle: [J] }, pre: ask("a", false), go: ["put U・S・A・MAGIC"], a: [J], end: (a, b, x) => cnt(x.A, /MOTORS》の能力/) === 0 && no(b.b, "ジェニー") },
  { q: 10, t: "トッパ・ルピア：負けそうな時に聞く・使えば勝つ", A: { battle: ["ボルシャック・NEX", "トッパ・ルピア"] }, B: { battle: [{ n: "大樹王 ギガンディダノス", tap: 1 }] }, pre: ask("a", true), go: ["atk NEX > ギガンディダノス"], end: (a, b, x) => x.A.asks.length === 1 && no(b.b, "ギガンディ") && has(a.b, "NEX") && no(a.b, "トッパ") },
  // release-1226b：ラブリー・ハートも同じ窓で聞く（答えるまで攻撃を送らない）
  { q: 11, t: "ラブリー・ハート：攻撃して、手札に戻す", A: { battle: ["ラブリー・ハート"] }, B: { battle: [{ n: DR, tap: 1 }] }, pre: ask("a", true), go: ["atk ラブリー > ドラゴン"], end: (a, b, x) => x.A.asks.length === 1 && has(a.b, "ラブリー") && has(b.h, "ドラゴン") },
  { q: 12, t: "ラブリー・ハート：攻撃して、使わない（バトルに負ける）", A: { battle: ["ラブリー・ハート"] }, B: { battle: [{ n: DR, tap: 1 }] }, pre: ask("a", false), go: ["atk ラブリー > ドラゴン"], end: (a, b, x) => x.A.asks.length === 1 && no(a.b, "ラブリー") && has(b.b, "ドラゴン") },
  { q: 13, t: "ラブリー・ハート：攻撃されて、手札に戻す", A: { battle: [DR] }, B: { battle: [{ n: "ラブリー・ハート", tap: 1 }] }, pre: ask("b", true), go: ["atk ドラゴン > ラブリー"], end: (a, b, x) => x.B.asks.length === 1 && has(a.h, "ドラゴン") && has(b.b, "ラブリー") },
  { q: 14, t: "ラブリー・ハート：攻撃されて、使わない", A: { battle: [DR] }, B: { battle: [{ n: "ラブリー・ハート", tap: 1 }] }, pre: ask("b", false), go: ["atk ドラゴン > ラブリー"], end: (a, b, x) => x.B.asks.length === 1 && has(a.b, "ドラゴン") && no(b.b, "ラブリー") },
  { q: 15, t: "トッパ・ルピア：勝てそうでも、アンタップできるなら聞く。使わない", A: { battle: ["ボルシャック・NEX", "トッパ・ルピア"] }, B: { battle: [{ n: J, tap: 1 }] }, pre: ask("a", false), go: ["atk NEX > ジェニー"], end: (a, b, x) => x.A.asks.length === 1 && has(a.b, "トッパ") && no(b.b, "ジェニー") },
];
