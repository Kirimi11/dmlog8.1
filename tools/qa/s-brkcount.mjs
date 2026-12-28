// 12-28：ブレイクが置きかわったシールドは、ブレイクされた数に入れない（公式Q&A 49036・43587・33466・34314・36950・43058・49914、総合ルール 112.3a・701.14b）
import { F } from "./lib.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length >= k;
const HC = "我竜塔第七層 ハッスル・キャッスル", ER = "宇宙妖精エリンギ", BS = "ボルシャック・ドラゴン", J = "解体人形ジェニー", BM = "ボルメテウス・ホワイト・ドラゴン", G = "O.S.D. ジェットストーン", MD = "王道ダチ モンキッド", SW = "ホワイト・スワン", BW = "凶戦士ブレイズ・クロー", BR = "聖霊龍王 バラディオス";
const UP = (n, u) => ({ n, up: 1, ...(u ? { under: u } : {}) }), no = (l, n) => !has(l, n);
const tapped = (x, P, n) => { const i = x.find(P, n), c = P.st().cards[i]; return !!(c && c.tap); };
const plus = (P, on) => (a, b, x) => has(b.b, ER) && tapped(x, x.A, J) === on;
const YES = "/^(する|はい|使う)$/";
const last = (x) => x.A.S().st || x.A.st();
export default [
  { q: 1, t: "ハッスル・キャッスルとエリンギを同時にブレイク：プラスは使えない", A: { battle: [BS, J] }, B: { shield: [UP(HC), ER] }, go: ["atk " + BS], end: plus(0, false) },
  { q: 2, t: "同じ（CPU対戦で人が攻撃）", cpu: true, A: { battle: [BS, J] }, B: { shield: [UP(HC), ER] }, go: ["atk " + BS], end: plus(0, false) },
  { q: 3, t: "裏向きの2つなら、プラスを使える", A: { battle: [BS, J] }, B: { shield: [HC, ER] }, go: ["atk " + BS], end: plus(0, true) },
  { q: 4, t: "キャッスルのほかに2つブレイクされれば、プラスを使える", A: { battle: ["ボルシャック・大和・ドラゴン", BS, J] }, B: { shield: [UP(HC), F, ER] }, go: ["atk 大和", "wait 4", "atk " + BS], a: ["シールド0+シールド1"], end: plus(0, true) },
  { q: 5, t: "表向きのシールド・ゴーも同じ", A: { battle: [BS, J] }, B: { shield: [UP(G), ER] }, go: ["atk " + BS], end: (a, b, x) => has(b.g, G) && plus(0, false)(a, b, x) },
  { q: 6, t: "下に重なったカードが手札に加わったG城は、ブレイクされている", A: { battle: [BS, J] }, B: { shield: [UP(HC, [F]), ER] }, go: ["atk " + BS], end: (a, b, x) => has(b.h, F) && plus(0, true)(a, b, x) },
  { q: 7, t: "モンキッド：キャッスルをブレイクしても「ブレイクした時」は使えない", A: { battle: [MD] }, B: { shield: [UP(HC), F, F] }, go: ["atk " + MD], a: ["シールド0"], end: (a, b, x) => !/山札の上から\d枚を見る/.test(x.all) && has(b.g, HC) },
  { q: 8, t: "モンキッド：ふつうのシールドなら使える", A: { battle: [MD] }, B: { shield: [UP(HC), F, F] }, go: ["atk " + MD], a: ["シールド1"], end: (a, b, x) => /山札の上から\d枚を見る/.test(x.all) },
  { q: 9, t: "ホワイト・スワン：キャッスルだけなら「ブレイクされた時」は使えない", A: { battle: [BW, J] }, B: { battle: [SW], shield: [UP(HC), F] }, go: ["atk " + BW], a: ["シールド0"], b: ["攻撃を受ける"], end: (a, b, x) => has(b.g, HC) && !tapped(x, x.A, J) },
  { q: 10, t: "ホワイト・スワン：ふつうのシールドなら使える", A: { battle: [BW, J] }, B: { battle: [SW], shield: [UP(HC), F] }, go: ["atk " + BW], a: ["シールド1"], b: ["攻撃を受ける", J], end: (a, b, x) => has(b.h, F) && tapped(x, x.A, J) },
  { q: 43587, t: "ボルメテウスの後の1つ目は、プラスを使えない", A: { battle: [BM, BW, J] }, B: { shield: [F, F, ER] }, go: ["atk " + BM, "wait 3", "atk " + BW], a: ["シールド0+シールド1"], end: (a, b, x) => b.g.length === 2 && plus(0, false)(a, b, x) },
  { q: 11, t: "ボルメテウス：「自分のクリーチャーがブレイクした時」（アッシュ・レイダー）は使えない", A: { battle: [BM, "疾駆竜 ボルシャック・アッシュ・レイダー"] }, go: ["atk " + BM], end: (a, b) => b.g.length === 2 && a.h.length === 0 },
  { q: 12, t: "ふつうのブレイクなら、アッシュ・レイダーで1つごとに引く", A: { battle: [BS, "疾駆竜 ボルシャック・アッシュ・レイダー"] }, go: ["atk " + BS], a: ["/^(引く|する|はい|使う)$/", "/^(引く|する|はい|使う)$/"], end: (a, b) => b.h.length === 2 && a.h.length === 2 },
  { q: 13, t: "ホワイト・スワン：効果で手札に加えただけなら使わない（ブレイクではない）", A: { battle: ["神討兵ズバット・リョウダン", J] }, B: { battle: [SW], shield: [F, F, F] }, go: ["atk 神討兵", "wait 1"], b: ["攻撃を受ける", J], end: (a, b, x) => b.h.length === 2 && (x.A.S().hist.entries.filter((e) => /ホワイト・スワン》の効果/.test(e.label)).length === 1) },
  { q: 14, t: "バラディオス：最後のシールドを攻撃でブレイクされた時", A: { battle: [BW, J] }, B: { battle: [BR], shield: [F] }, go: ["atk " + BW], end: (a, b, x) => tapped(x, x.A, J) },
  { q: 15, t: "キャッスルだけをブレイクしても、ターボラッシュは使えない", A: { battle: [BW, "ギガクローズ"] }, B: { shield: [UP(HC), F, F] }, go: ["atk " + BW, (x) => { x.tr = (x.A.st().brk || []).length; }], a: ["シールド0"], end: (a, b, x) => has(b.g, HC) && (x.A.st().brk || []).length === 0 },
  { q: 36950, t: "ギャラクシー：かわりに手札に加えたシールドは、ブレイクされた数に入らない", A: { battle: [BS, J] }, B: { battle: ["反転する不完全 ギャラクシー"], shield: [UP(G), ER, F] }, go: ["atk " + BS], a: ["シールド0+シールド1"], b: ["使う"], end: (a, b, x) => plus(0, false)(a, b, x) },
  { q: 16, t: "P・サファイア：ブレイクのかわりなので、プラスは使えない", A: { battle: ["神青輝 P・サファイア", J] }, B: { shield: [F, F, ER] }, go: ["atk 神青輝"], end: (a, b, x) => b.g.length === 2 && plus(0, false)(a, b, x) },
  { q: 17, t: "《解体人形ジェニー》は残り、自分のターンに自分でブレイクした分は、次の相手のターンに数えない", A: { battle: [BW, J] }, B: { shield: [F, ER, F] }, go: [(x) => x.B.S().change("点検", (s) => { s.brokenMe = 1; s.brokenK = "me"; }), "atk " + BW], a: ["シールド1"], end: plus(0, false) },
];
