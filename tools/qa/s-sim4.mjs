// 複雑な処理：同時の誘発の順番（4）
import { F } from "./lib.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0), some = (l, n) => l.some((x) => x.includes(n));
const J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", DEC = "/宣言する/", MU = "無頼勇騎ゴンタ", OK = "/^する$/";
const all = (P, f = {}) => (x) => x.fx(x[P], [{ k: "all", from: "battle", to: "grave", f, cond: "カード" }]);
const kill = (P, n = 1) => (x) => x.fx(x[P], [{ k: "pick", from: "battle", n, upTo: false, may: false, to: "grave", f: {} }]);
const FN = "堕魔 ドゥポイズ";
export default [
  { q: 38641, t: "ガルザ・ガルザ・ガルザ：墓地のファンキー・ナイトメアが3体では出せない", A: {}, B: { grave: ["歓楽龍 ガルザ・ガルザ・ガルザ", ...X(3, "オタカラ・アッタカラ")] }, go: ["end", "wait 2"], b: [OK], end: (a, b) => b.b.length === 0 && b.g.length === 4, v: 1 },
  { q: 38581, t: "ブルーバードと、マーク能力で出したクリーチャーの出た時：どちらからでも", A: { battle: ["つぶやきブルーバード"], hand: ["キング・マニフェスト"], deck: X(6, "二角の超人") }, B: {}, go: ["put キング"], a: ["二角", "/^はい/", "二角"], end: (a) => has(a.b, "二角の超人", 2), v: 1 },
  { q: 34342, t: "墓守の鐘ベルリン：3枚捨てたら3回、6枚まで戻せる", A: { hand: ["ニコル・ボーラス"] }, B: { battle: ["墓守の鐘ベルリン"], hand: [F, F, F], grave: X(6, J) }, go: ["put ニコル"], b: ["予言者クルト+予言者クルト+予言者クルト", "ジェニー+ジェニー", "ジェニー+ジェニー", "ジェニー+ジェニー"], end: (a, b) => b.h.length === 6, v: 1 },
  { q: 33408, t: "コスパンダメソッド：離れた時の能力は、2回目のマーク能力の後", opt: { payMana: true }, A: { hand: ["コスパンダメソッド"], mana: X(9, "アクア・サーファー") }, B: { battle: [J, DR] }, go: ["use コスパンダ"], a: ["/バズレンダ|追加/", J, DR], end: (a, b) => b.b.length === 0, v: 1 },
  { q: 31629, t: "SMAPON：シールドが0なら、出た時の能力が2つ", A: { battle: [DR] }, B: { shield: ["SMAPON"], battle: [] }, go: ["atk ボルシャック"], b: [DEC], end: (a, b, x) => has(b.b, "SMAPON"), v: 1 },
  { q: 38770, t: "ライト・ブーメラン：自身を手札に戻したら、スペース・チャージ：光が働く", A: { battle: ["光器ペトローバ"], hand: ["ライト・ブーメラン"] }, B: {}, go: ["spell ライト"], a: ["ライト・ブーメラン"], end: (a) => has(a.h, "ライト・ブーメラン"), v: 1 },
  { q: 31783, t: "Q.Q.QX.：山札に加えることはでき、順番は変わらない", A: { battle: ["Q.Q.QX.／終葬 5.S.D."] }, B: { grave: [J], deck: [F, DR, F, DR] }, go: [(x) => x.fx(x.B, [{ k: "all", from: "grave", to: "deck", shuffle: true, f: {}, cond: "カード" }, { k: "shuffle" }])], end: (a, b, x) => x.B.z().deck.length === 5, v: 1 },
  { q: 34387, t: "ド・ラガンザーク：魔導具が足りなければ、召喚したことにならない", A: { hand: ["大卍罪 ド・ラガンザーク 卍", "卍月 ガ・リュザーク 卍／卍・獄・殺"], grave: X(3, FN) }, B: {}, go: ["end", "wait 2"], a: [OK], end: (a) => a.b.length === 0 && has(a.h, "ガ・リュザーク"), v: 1 },
  { q: 38562, t: "ギリゾンビ：無月の門で墓地の魔導具を下に入れても、誘発しない", A: { hand: ["凶鬼卍号 メラヴォルガル", FN], battle: [FN], grave: ["暴毛猫 ギリゾンビ", FN, FN, FN] }, B: { shield: 5 }, go: ["put 堕魔", "end", "wait 2"], a: ["堕魔", "/^する$|無月/"], end: (a, b, x) => has(a.g, "ギリゾンビ"), v: 1 },
  { q: 32917, t: "ドギラゲンム：付けたクリーチャーごと同時に破壊されたら、引くのは1枚", A: { battle: ["The ジョギラゴン・アバレガン", "蒼卍龍 ドギラゲンム", F, F, J], deck: 8 }, B: {}, go: [(x) => x.A.S().change("点検", (s) => { const [g, a] = s.z.battle; s.cards[a] = { ...s.cards[a], aura: g }; }), all("A", { type: "クリーチャー" })], a: [OK, OK, OK, OK], end: (a) => a.h.length === 1, v: 1 },
  { q: 38731, t: "ガイオウバーン：2度目の勝利なら、スレイヤーで破壊される前に龍解", A: { battle: [{ n: "最終龍覇 グレンモルト", eq: 1 }, "覇闘将龍剣 ガイオウバーン"] }, B: { battle: [{ n: F, tap: 1 }, { n: "解体人形ジェニー", tap: 1 }] }, go: [(x) => x.A.S().change("点検", (s) => { const [g, w] = s.z.battle; s.cards[w] = { ...s.cards[w], on: g }; }), "atk グレンモルト > 予言者", (x) => x.A.S().change("点検", (s) => { const [g] = s.z.battle; s.cards[g] = { ...s.cards[g], tap: false }; }), "atk グレンモルト > 解体"], end: (a) => some(a.b, "ガイラオウ"), v: 1 },
  { q: 32858, t: "龍断ノ裁キ2枚：表向きが5枚なら、1枚だけ唱えられる", A: { battle: [DR] }, B: { hand: X(2, "天地ヲ別ツ龍断ノ裁キ"), shield: X(5, { n: F, up: 1 }) }, go: ["atk ボルシャック"], b: ["宣:龍断", "宣:龍断", "予言者+予言者+予言者", "予言者"], end: (a, b) => has(b.h, "龍断") || b.h.length >= 1, v: 1 },
];
