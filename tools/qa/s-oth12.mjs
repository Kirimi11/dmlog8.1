// 残り：その他（12）：日付のない古い質問のうち、まちがえやすそうな物（5つ目）
import { F } from "./lib.mjs";
const has = (l, s, n = 1) => l.filter((x) => x.includes(s)).length >= n, no = (l, s) => !l.some((x) => x.includes(s)), X = (n, s) => Array.from({ length: n }, () => s), YES = "/^する$/";
const J = "解体人形ジェニー", CB = "凶戦士ブレイズ・クロー", BS = "ボルシャック・ドラゴン", DG = "燃える革命 ドギラゴン", DB = "龍素記号Tb ドロダブル Bros．";
export default [
  { q: 37286, t: "ボッカン・ポルカ：ドラゴンズ・サインはドラゴンではない", A: { hand: ["ボッカン・ポルカ"], deck: ["ドラゴンズ・サイン", BS, F, F, F, F, F, F] }, go: ["put ボッカン"], end: (a) => a.d[0] === BS && a.d.slice(-5).includes("ドラゴンズ・サイン"), v: 1 },
  { q: 37283, t: "ドギラゴン・エントリー：シールドが0でも唱えられて、ドラゴンを出せる", A: { hand: ["ドギラゴン・エントリー", BS, "ボルバルザーク・エクス"], shield: 0 }, go: ["spell ドギラゴン"], a: ["エクス"], end: (a) => has(a.b, "エクス") || a.g.length === 1, v: 1 },
  { q: 37271, t: "正体不明：このターンの後、相手が追加のターンを得る（相手のターンが2回続く）", A: { hand: ["正体不明"] }, go: ["sum 正体不明", "end", "wait 2", "b:end", "wait 3"], end: (a, b, x) => x.A.S().vsTurn !== "me", v: 1 },
  { q: 37237, t: "燃える革命 ドギラゴン：シールド3つで出たら、革命2は使えない（後で2つになっても）", A: { battle: [CB], hand: [DG], shield: 3 }, go: ["sum 燃える革命"], a: [CB], end: (a, b, x) => has(a.b, "ドギラゴン") && !/ゲームに負けない/.test(a.L.join()), v: 1 },
  { q: 37237.1, t: "燃える革命 ドギラゴン：シールド2つなら使える", A: { battle: [CB], hand: [DG], shield: 2 }, go: ["sum 燃える革命"], a: [CB], end: (a, b, x) => /負けない/.test(a.L.join()), v: 1 },
  { q: 37193, t: "アリシオン：シールドがなければ、エスケープは使えない", A: {}, B: { battle: ["堅牢の翼 アリシオン"], shield: 0 }, go: ["kill アリシオン"], b: [YES], end: (a, b) => b.b.length === 0, v: 1 },
  { q: 37193.1, t: "アリシオン：シールドがあれば、破壊されるかわりに手札に戻す", A: {}, B: { battle: ["堅牢の翼 アリシオン"], shield: 2 }, go: ["kill アリシオン"], b: [YES, "/シールド/"], end: (a, b) => b.b.length === 1 && b.h.length === 1, v: 1 },
  { q: 37183, t: "クローチェ・フオーコ：自分の墓地だけでも、山札に戻してシャッフルする", A: { hand: ["龍素記号Xf クローチェ・フオーコ"], grave: [F, F] }, go: ["put 龍素"], end: (a) => a.g.length === 0 && a.d.length === 22, v: 1 },
  { q: 37142, t: "スタグネイト：ターンのはじめにアンタップしないだけで、効果ではアンタップできる", A: { battle: [{ n: F, tap: 1 }] }, B: { battle: [{ n: "聖霊龍王 スタグネイト", tap: 1, under: [F] }] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "untap", f: {} }])], a: [F], end: (a) => !a.b[0].startsWith("↷"), v: 1 },
  { q: 37142.1, t: "スタグネイト：タップしていれば、相手のターンのはじめにアンタップしない", A: { battle: [{ n: F, tap: 1 }] }, B: { battle: [{ n: "聖霊龍王 スタグネイト", tap: 1, under: [F] }] }, go: ["end", "wait 2", "b:end", "wait 3"], end: (a) => a.b[0].startsWith("↷"), v: 1 },
  { q: 37135, t: "ドロダブル2体：相手が1枚引いた時、それぞれ使える", A: {}, B: { battle: [DB, DB] }, go: [(x) => x.fx(x.A, [{ k: "draw", n: 1, may: false }])], b: [YES, YES], end: (a, b) => b.h.length === 4, v: 1 },
  { q: 37159, t: "ティグヌス：自分の呪文の効果では捨てられる", A: { battle: ["聖鐘の翼 ティグヌス"], hand: ["エナジー・ライト", F] }, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, may: false, to: "grave", f: {} }])], a: [F], end: (a) => has(a.g, F), v: 1 },
  { q: 37458, t: "ティオス：シールドのカードの枚数（重ねた分も）でパワーが決まる", A: { battle: ["命運の守護者ティオス"], shield: [{ n: F, under: [F, F] }, F] }, go: [(x) => (x.p = x.B.S().oppSnap.battle[0].p)], end: (a, b, x) => (console.log(x.p), x.p === 4000), v: 1 },
];
