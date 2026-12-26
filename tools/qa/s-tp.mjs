// 12-26：お互いの画面をまたぐ時も、ターン・プレイヤーの効果を先に処理する（総合ルール 101.4）
import { F } from "./lib.mjs";
const X = (n, s) => Array.from({ length: n }, () => s), YES = "/^する$/", GR = "スライサー＝グライサー", FI = "命の集う聖域 フィオナの森", SH = "アクア・シャークス", J = "解体人形ジェニー";
const before = (t, a, b) => { const i = t.search(a), j = t.search(b); return i >= 0 && j >= 0 && i < j; };
const DA = /A　見える 命の集う聖域[^\n]*\n[^\n]*A ［する］|A ［する］/, DB = /B ［する］/;
export default [
  { q: 1, t: "先に破壊した後、もう1つの「引く」は相手の「破壊された時」より先", A: { battle: [FI], hand: [GR] }, B: { battle: [SH] }, go: ["put スライサー", "wait 3"], a: ["スライサー", "グライサー", "シャークス", YES], b: [YES], end: (a, b, x) => a.h.length === 1 && b.h.length === 1 && before(x.log, DA, DB), v: 1 },
  { q: 2, t: "フィオナの森が2枚あっても、全部先", A: { battle: [FI, FI, FI], hand: [GR] }, B: { battle: [SH] }, go: ["put スライサー", "wait 3"], a: ["スライサー", "グライサー", "シャークス", YES, YES, YES], b: [YES], end: (a, b, x) => a.h.length === 3 && b.h.length === 1 && x.log.lastIndexOf("A ［する］") < x.log.indexOf("B ［する］"), v: 1 },
  { q: 3, t: "2体を別々の効果で破壊：相手の2つの「破壊された時」は、こちらの引くの後", A: { battle: [FI, FI], hand: [GR] }, B: { battle: [SH] , hand: [] }, go: ["put スライサー", "wait 3"], a: ["スライサー", "フィオナ", YES, "グライサー", "シャークス", YES], b: [YES], end: (a, b, x) => a.h.length === 2 && b.h.length === 1 && x.log.lastIndexOf("A ［する］") < x.log.indexOf("B ［する］"), v: 1 },
  { q: 4, t: "相手がCPUでも同じ", cpu: true, A: { battle: [FI, FI, FI], hand: [GR] }, B: { battle: [SH] }, go: ["put スライサー", "wait 6"], a: ["スライサー", "グライサー", "シャークス", YES, YES, YES], end: (a, b, x) => a.h.length === 3 && b.h.length === 1, v: 1 },
  { q: 5, t: "ターン・プレイヤーの破壊された時も、相手の破壊された時より先（お互いに破壊）", A: { battle: [SH, FI], hand: ["学校男"] }, B: { battle: [SH] }, go: ["put 学校男", "wait 4"], a: ["学校男", "学校男", "シャークス+学校男", YES, YES], b: ["シャークス", YES], end: (a, b, x) => b.h.length === 1, v: 1 },
];
