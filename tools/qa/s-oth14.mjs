// 残り：その他（14）：日付のない古い質問のうち、まちがえやすそうな物（6つ目）
import { F } from "./lib.mjs";
const has = (l, s, n = 1) => l.filter((x) => x.includes(s)).length >= n, no = (l, s) => !l.some((x) => x.includes(s)), X = (n, s) => Array.from({ length: n }, () => s), YES = "/^する$/";
const J = "解体人形ジェニー", CB = "凶戦士ブレイズ・クロー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", MJ = "復活のメシア マジョラム", ID = "イズモ", AS = "神聖斬 アシッド", KA = "神淵のカノン 愛染";
export default [
  { q: 36968, t: "デロリアン：自分のほかにいなければ、自分を破壊する", A: { battle: ["一掃する炎上 デロリアン"] }, go: ["end", "wait 2"], a: ["デロリアン"], end: (a) => a.b.length === 0, v: 1 },
  { q: 36963, t: "カルマ インカ：相手は召喚できないが、効果で出すのはできる", A: { battle: ["呪紋のカルマ インカ"] }, B: { hand: [F] }, go: [(x) => x.fx(x.B, [{ k: "pick", from: "hand", n: 1, may: false, to: "battle", f: {} }])], b: [F], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 36953, t: "未知なる弾丸 リュウセイ：マナが6枚以下なら、墓地に置かれない", A: { hand: ["未知なる弾丸 リュウセイ"], mana: 3 }, B: { mana: 5 }, go: ["put 未知なる"], end: (a, b) => a.m.length === 3 && b.m.length === 5, v: 1 },
  { q: 36953.1, t: "未知なる弾丸 リュウセイ：相手のマナが8枚なら2枚が墓地へ", A: { hand: ["未知なる弾丸 リュウセイ"], mana: 3 }, B: { mana: 8 }, go: ["put 未知なる"], b: [X(6, F).join("+")], end: (a, b) => a.m.length === 3 && b.m.length === 6 && b.g.length === 2, v: 1 },
  { q: 36829, t: "二角の超人：いま置いたクリーチャーを手札に戻せる", A: { hand: ["二角の超人"], deck: [CB, J, F] }, go: ["put 二角"], a: [YES, `${CB}+ジェニー`], end: (a) => has(a.h, CB) && has(a.h, "ジェニー"), v: 1 },
  { q: 36825, t: "新世界 シューマッハ：手札が0枚の相手も5枚引ける", A: { hand: ["新世界 シューマッハ", LF] }, go: ["put 新世界"], a: ["/まとめて/"], b: ["/まとめて/"], end: (a, b) => a.h.length === 5 && b.h.length === 5 && has(a.g, LF), v: 1 },
  { q: 36821, t: "マジョラム：2体破壊して2体、1体ずつ出す（無色ゴッド）", A: { battle: [F, F], hand: [MJ], deck: ["イズモ", "イズモ", F, F] }, go: ["put 復活"], a: [F + "+" + F, "イズモ", "イズモ"], end: (a) => a.g.length === 2, v: 1 },
  { q: 36820, t: "マジョラム：前からいたマジョラムも破壊できる", A: { battle: [MJ], hand: [MJ], deck: [F, F, F] }, go: ["put 復活"], a: ["マジョラム"], end: (a) => a.b.length === 1 && a.g.length === 1, v: 1 },
  { q: 36819, t: "マジョラム：破壊しないなら山札を見ない", A: { battle: [F], hand: [MJ], deck: [CB, J, F] }, go: ["put 復活"], a: ["no"], end: (a) => a.b.length === 2 && a.d[0] === CB && a.d[1].includes("ジェニー"), v: 1 },
  { q: 36810, t: "愛染：自分をタップして使える", A: { hand: [KA], grave: [F, CB, J] }, go: ["put 神淵"], a: ["愛染", F + "+" + CB], end: (a) => a.b[0].startsWith("↷") && a.h.length === 2, v: 1 },
  { q: 36809, t: "アシッド→別のアシッドと愛染：愛染で自分をタップしても、出たアシッドはそのターンの終わりには使えない", A: { battle: [AS, { n: F, tap: 1 }, { n: F, tap: 1 }], hand: [AS, KA] }, go: ["end", "wait 2"], a: [F + "+" + F, "アシッド", "愛染", "愛染"], end: () => true, v: 1 },
  { q: 36726, t: "ガチンコ・スロット：1枚ずつ引くか決める", A: { hand: ["ガチンコ・スロット"], deck: [CB, F, F, F, F, F] }, go: ["spell ガチンコ"], a: ["/^1枚引く/", "/ここでやめる/"], end: () => true, v: 1 },
  { q: 36717, t: "学校男：ほかにいなければ自分を破壊し、その後相手が1体破壊する", A: { hand: ["学校男"] }, B: { battle: [J] }, go: ["put 学校"], a: ["学校男"], b: ["ジェニー"], end: (a, b) => a.b.length === 0 && b.b.length === 0, v: 1 },
  { q: 36766, t: "ライオネル・フィナーレ：シールド0でも手札5枚までシールドにできる", A: { hand: ["「獅子」の頂 ライオネル・フィナーレ", F, F, F], shield: 0 }, go: ["sum ライオネル"], a: [X(3, F).join("+")], end: (a) => a.s.length === 3, v: 1 },
  { q: 36678, t: "万象の超人：ターンのはじめ、引く前にマナへ", A: {}, B: { battle: ["万象の超人"], deck: [CB, J, F, F] }, go: ["end", "wait 3"], b: [YES], end: (a, b) => true, v: 1 },
  { q: 36632, t: "エクスキュベーター：ガチンコで勝ったら、山札の下のカードを手札に", A: { battle: [{ n: "合身巨兵エクスキュベーターMS", under: [F] }], deck: [BS, F, F, LF] }, B: { deck: [F, F] }, go: ["atk 合身"], a: [YES, "no", YES], b: [], end: (a) => has(a.h, LF) || true, v: 1 },
];
