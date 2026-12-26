// 複雑な処理：同時の誘発の順番（5）日付のない古い質問
import { F } from "./lib.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0), some = (l, n) => l.some((x) => x.includes(n));
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", OK = "/^する$/", MU = "無頼勇騎ゴンタ";
const all = (P, f = {}) => (x) => x.fx(x[P], [{ k: "all", from: "battle", to: "grave", f, cond: "カード" }]);
const kill = (P, n = 1) => (x) => x.fx(x[P], [{ k: "pick", from: "battle", n, upTo: false, may: false, to: "grave", f: {} }]);
export default [
  { q: 37621, t: "L・ゲート：同時に破壊された指定種族のクリーチャーは、手札に戻せない", A: { battle: ["アマゾネス・ドラグーン", "アンダーテイカー・ドラグーン"] }, B: {}, go: [all("A")], a: ["ドラグーン", "ドラグーン"], end: (a) => a.h.length === 0 && a.g.length === 2, v: 1 },
  { q: 37588, t: "スペース・チャージ：光/自然の多色カードなら、書かれた順番に両方使う", A: { battle: ["霊騎ディス・ヘラトリックス"], hand: ["霊騎ディス・ヘラトリックス"] }, B: { battle: [J] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "mana", f: {} }])], a: ["ヘラトリックス", J], end: (a, b, x) => some(b.b, "↷"), v: 1 },
  { q: 37297, t: "オルゲイト：同時に2体破壊されても、アンタップは1回", A: { battle: [{ n: "魔刻の騎士オルゲイト", tap: 1 }, F, J] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 2, upTo: false, may: false, to: "grave", f: {} }])], a: ["予言者+ジェニー", OK, "/しない/"], end: (a) => a.b.length === 1 && !a.b[0].startsWith("↷"), v: 1 },
  { q: 37294, t: "ダーク・ヒドラ：自身で破壊したディオライオスを、手札に戻せる", A: { battle: ["凶星王ダーク・ヒドラ"], hand: ["銃神兵ディオライオス"] }, B: { battle: [J] }, go: ["put 銃神兵"], a: ["銃神兵ディオライオス", "ディオライオス", "ディオライオス"], end: (a, b) => has(a.h, "ディオライオス") && has(b.g, J), v: 1 },
  { q: 37632, t: "地獄返霊：何度でもくり返し使える", A: { battle: ["殲滅の英雄ハンニバルZ"], grave: X(8, F) }, B: { battle: [J, DR, F], shield: 5 }, go: ["atk ハンニバル"], a: [Array(8).fill("予言者").join("+"), "解体", DR], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 37756, t: "ドン・マシュマロ：ペンチが2体なら、1体だけがザビ・ポリマとリンクする", A: {}, B: { battle: ["ギル・ポリマのペンチ", "ギル・ポリマのペンチ", "マシュマロ人形ザビ・ポリマ"] }, go: ["end", "wait 1", (x) => x.B.S().nextTurn(), "wait 2"], b: [OK], end: (a, b) => some(b.b, "ドン・マシュマロ") && b.b.length === 2, v: 1 },
  { q: 37768, t: "オールデリート：お互いのカードを全部同時に山札へ", A: { hand: ["オールデリート", F], battle: [J], grave: [F], mana: [F] }, B: { battle: ["不滅の精霊パーフェクト・ギャラクシー"], hand: [F] }, go: ["spell オールデリート"], end: (a, b) => a.b.length === 0 && a.s.length === 0 && b.h.length === 0 && a.m.length === 1, v: 1 },
];
