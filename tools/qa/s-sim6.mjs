// 複雑な処理：同時の誘発の順番（6）日付のない古い質問
import { F } from "./lib.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0), some = (l, n) => l.some((x) => x.includes(n));
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", OK = "/^する$/", MU = "無頼勇騎ゴンタ", GOD = "邪妃左神 バンバーシュート", AP = "アポカリプス・デイ";
const all = (P, f = {}) => (x) => x.fx(x[P], [{ k: "all", from: "battle", to: "grave", f, cond: "カード" }]);
const kn = (P, n) => (x) => x.fx(x[P], [{ k: "pick", from: "battle", n, upTo: false, may: false, to: "grave", f: {} }]);
const wt = (x, s) => x.all.split(s).length - 1;
export default [
  { q: 37134, t: "ゴシック・ヘレン：いっしょに破壊されたら、自身の分だけ", A: { battle: ["救済の精霊龍 ゴシック・ヘレン", J], deck: X(6, F) }, B: {}, go: [all("A")], a: [F, F], end: (a) => a.b.length === 1, v: 1 },
  { q: 37096, t: "チューシャ・ジューシャ：いっしょに破壊されたクリーチャーも手札に戻せる", A: { battle: ["チューシャ・ジューシャ", DR] }, B: {}, go: [all("A")], a: [DR], end: (a) => has(a.h, DR), v: 1 },
  { q: 37032, t: "バンバーシュート：2体同時に破壊されたら、2回使える", A: { battle: [GOD, J, F], grave: X(3, GOD), shield: 0 }, B: {}, go: [kn("A", 2)], a: ["ジェニー+予言者", "バンバー", "バンバー"], end: (a) => a.s.length === 2, v: 1 },
  { q: 36813, t: "キャロル：2枚まとめて捨てるので、戻ったキャロルをもう一度は捨てられない", A: { hand: ["ロスト・ソウル"] }, B: { hand: ["夜露死苦 キャロル", J], mana: ["アクア・サーファー", DR] }, go: ["spell ロスト"], b: ["効果 1"], end: (a, b) => has(b.h, "キャロル") && has(b.g, J), v: 1 },
  { q: 36704, t: "ベートーベン：いっしょに離れるドラゴンも、両方手札に戻る", A: { hand: [AP], battle: X(4, F) }, B: { battle: ["「戦慄」の頂 ベートーベン", DR] }, go: ["spell アポカリ"], end: (a, b) => b.h.length === 2, v: 1 },
  { q: 36700, t: "鬼丸「王牙」：いっしょに離れるハンターも、両方手札に戻る", A: { hand: [AP], battle: X(4, F) }, B: { battle: ["黄金龍 鬼丸「王牙」", "流星のガイアッシュ・カイザー"] }, go: ["spell アポカリ"], end: (a, b) => b.h.length === 2, v: 1 },
  { q: 36198, t: "フィスタ2体：両方とも山札の下へ", A: { battle: X(2, "予言者フィスタ"), deck: 5 }, B: {}, go: [all("A")], end: (a, b, x) => x.A.z().deck.length === 7, v: 1 },
  { q: 36179, t: "カイザー・アイニー：下に4枚あれば、2体とも救える", A: { hand: [AP], battle: X(4, F) }, B: { battle: [{ n: "火之鳥カイザー・アイニー", under: X(4, F) }, DR] }, go: ["spell アポカリ"], b: ["効果 1", "予言者+予言者", "効果 1", "予言者+予言者"], end: (a, b) => b.b.length === 2, v: 1 },
  { q: 36179.1, t: "カイザー・アイニー：下に2枚なら、1体だけ", A: { hand: [AP], battle: X(4, F) }, B: { battle: [{ n: "火之鳥カイザー・アイニー", under: X(2, F) }, DR] }, go: ["spell アポカリ"], b: ["効果 1", "予言者+予言者", "効果 1", "予言者+予言者"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 36165, t: "シンカイヤヌス：火のクリーチャーが2体出たら、2回裏返って元に戻る", A: { battle: ["時空の戦猫シンカイヤヌス"], hand: [DR, "凶戦士ブレイズ・クロー"] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 2, upTo: false, may: false, to: "battle", f: {} }])], a: ["ボルシャック+ブレイズ"], end: (a, b, x) => some(a.b, "ヤヌス"), v: 1 },
  { q: 35939, t: "ドリッピー：進化元3体の進化クリーチャーが破壊されたら、4回", A: { battle: ["惑星の勇者ドリッピー", { n: "超竜バジュラ", under: [F, F, F] }], deck: 10 }, B: {}, go: [kn("A", 1)], a: ["バジュラ", "効果 1", "効果 1", "効果 1", "効果 1"], end: (a, b, x) => wt(x, "表向き") >= 4, v: 1 },
  { q: 36214, t: "ピュアガゼルスター：次に加えるシールドは、何枚でもS・トリガー", A: { hand: ["ピュアガゼルスター"], shield: [J, J, F] }, B: { hand: [F] }, go: ["put ピュア", (x) => x.fx(x.A, [{ k: "pick", from: "shield", n: 2, upTo: false, may: false, to: "hand", f: {}, st: 1 }])], a: ["1枚目+2枚目", "/宣言する/"], end: (a) => true, v: 1 },
  { q: 36451, t: "シャチホコ・カイザー：自壊したジェニーでも働く", A: { battle: ["天下統一シャチホコ・カイザー"], hand: ["特攻人形ジェニー"], hyper: ["激天下！シャチホコ・カイザー"] }, B: { hand: [F] }, go: ["put 特攻人形"], a: ["特攻", OK, "シャチホコ"], end: (a) => has(a.g, "特攻人形") && a.b.length === 2, v: 1 },
  { q: 36270, t: "不知火の超人：3体出たら、ブレイクが3増える", A: { battle: ["不知火の超人"], hand: [F, J, DR] }, B: { shield: 5 }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 3, upTo: false, may: false, to: "battle", f: {} }]), "atk 不知火"], a: ["予言者+ジェニー+ボルシャック"], end: (a, b) => b.s.length <= 1, v: 1 },
];
