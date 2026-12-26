// 残り：その他（13）：マーシャル・タッチ、ホーリー・フィールド、城など（日付のない古い質問）
import { F } from "./lib.mjs";
const has = (l, s, n = 1) => l.filter((x) => x.includes(s)).length >= n, no = (l, s) => !l.some((x) => x.includes(s)), X = (n, s) => Array.from({ length: n }, () => s), YES = "/^する$/";
const J = "解体人形ジェニー", CB = "凶戦士ブレイズ・クロー", LF = "フェアリー・ライフ", AM = "アラゴト・ムスビ", KR = "予言者カーラ";
export default [
  { q: 37569, t: "マーシャル・タッチ：ほかのクリーチャーがいなければ何も起きない", A: { hand: [AM] }, go: ["put アラゴト"], end: (a) => a.m.length === 0 && a.b.length === 1, v: 1 },
  { q: 37565, t: "マーシャル・タッチ：ほかのクリーチャーを手札に戻して使う", A: { battle: [F], hand: [AM] }, go: ["put アラゴト"], a: [F], end: (a) => a.m.length === 1 && a.b.length === 1 && has(a.h, F), v: 1 },
  { q: 37567, t: "マーシャル・タッチ：2体戻しても1回だけ（1体しか戻せない）", A: { battle: [F, F], hand: [AM] }, go: ["put アラゴト"], a: [F, F], end: (a) => a.m.length === 1 && a.b.length === 2, v: 1 },
  { q: 37568, t: "マーシャル・タッチ：マナ爆誕で召喚した時も使える", opt: { payMana: true }, A: { battle: [F], mana: [AM, ...X(6, LF)] }, go: ["zuse アラゴト"], a: [F], end: (a) => has(a.b, "アラゴト") && has(a.h, F), v: 1 },
  { q: 37464, t: "ホーリー・フィールド：シールドがお互い0でも使える（ブロッカーになる）", A: { battle: [CB] , shield: 0 }, B: { battle: [KR], shield: 0 }, go: ["atk ブレイズ"], b: ["カーラ", "/ブロック/"], end: (a, b) => a.g.length + b.g.length > 0, v: 1 },
  { q: 37454, t: "城：シールドがなければ要塞化できない", A: { hand: ["ハッスル・キャッスル"], shield: 0 }, go: ["use ハッスル"], end: (a) => a.h.length === 1, v: 1 },
  { q: 37587, t: "多色スペース・チャージ：使わないこともできる", A: { battle: ["ケロディス・三郎"], hand: ["天災 デドダム"] }, B: { battle: [J] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, may: false, to: "mana", f: {} }])], a: ["デドダム", "no"], end: (a, b) => b.b.length === 1, v: 1 },
  { q: 37591, t: "多色スペース・チャージ：効果で置いた時も使える", A: { battle: ["ケロディス・三郎"], hand: ["天災 デドダム"] }, B: { battle: [J] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, may: false, to: "mana", f: {} }])], a: ["デドダム", "効果 1", "/^決定/", "相:ジェニー"], end: (a, b) => b.b.length === 0, v: 1 },
];
