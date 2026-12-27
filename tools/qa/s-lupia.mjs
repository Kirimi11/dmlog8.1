// 12-27：マジシャン・ルピア（捨てたカードで引く枚数）と、龍后凰翔クイーン・ルピア（自分を破壊してメクレイド）
import { F } from "./lib.mjs";
const has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length >= k;
const J = "解体人形ジェニー", M = "マジシャン・ルピア", Q = "龍后凰翔クイーン・ルピア", C = "コッコ・ルピア", KH = "デーモン・ハンド";
export default [
  { q: 1, t: "マジシャン：ファイアー・バードでないカードを捨てたら1枚だけ引く（手札1枚）", A: { hand: [M, J] }, B: {}, go: ["sum " + M], a: [J], end: (a) => a.h.length === 1 && has(a.g, J) },
  { q: 2, t: "マジシャン：手札が何枚もある時", A: { hand: [M, J, C, KH] }, B: {}, go: ["sum " + M], a: [J], end: (a) => a.h.length === 3 && has(a.g, J) },
  { q: 3, t: "マジシャン：ファイアー・バードを捨てたら2枚引く", A: { hand: [M, J, C, KH] }, B: {}, go: ["sum " + M], a: [C], end: (a) => a.h.length === 4 && has(a.g, C) },
  { q: 4, t: "マジシャン：手札がなければ1枚だけ引く", A: { hand: [M] }, B: {}, go: ["sum " + M], a: [], end: (a) => a.h.length === 1 && !a.g.length },
  { q: 5, t: "マジシャン：2体続けて（前にファイアー・バードを捨てた後）", A: { hand: [M, M, C, J, KH] }, B: {}, go: ["sum " + M, "sum " + M], a: [C, "=" + J], end: (a) => has(a.g, J) && has(a.g, C) && a.h.length === 4 },
  { q: 6, t: "マジシャン：クイーンのメクレイドから出て、ファイアー・バードでないカードを捨てる", A: { battle: [Q, C], hand: [J, KH], deck: [M, F, F, F, F, F, F, F] }, B: {}, go: ["atk " + Q], a: [C, M, "=" + J], end: (a) => a.h.length === 2 && has(a.g, J) },
  { q: 7, t: "マジシャン：クイーンのメクレイドから出て、手札がない", A: { battle: [Q, C], deck: [M, F, F, F, F, F, F, F] }, B: {}, go: ["atk " + Q], a: [C, M], end: (a) => a.h.length === 1 },
  { q: 8, t: "マジシャン：CPU戦でない相手のターンなど・ゲンムエンペラー等なし・手札がファイアー・バード1枚", A: { hand: [M, C] }, B: {}, go: ["sum " + M], a: [C], end: (a) => a.h.length === 2 },
  { q: 9, t: "マジシャン：捨てた時に出るカードを捨てる", A: { hand: [M, "永遠のリュウセイ・カイザー"] }, B: {}, go: ["put " + M], a: ["リュウセイ"], end: (a) => a.h.length === 1 },
  { q: 11, t: "クイーン：自分を破壊してメクレイド。残す確認は出ない", A: { battle: [Q, C], deck: ["アリス・ルピア", F, F, F, F] }, B: {}, go: ["atk " + Q], a: [Q, "アリス"], end: (a) => has(a.g, Q) && has(a.b, "アリス") && has(a.b, C) },
];
