// 残していた質問（あとから直した分）
import { F } from "./lib.mjs"; import { N, has, no, X, YES } from "./n.mjs";
const J = "解体人形ジェニー", LF = "フェアリー・ライフ", BS = "ボルシャック・ドラゴン", DH = "デーモン・ハンド", ST = "スパイラル・ゲート", PM = { payMana: true }, AQ = N("アクア少年"), KZ = "暗黒の騎士ザガーン", BR = "シャーマン・ブロッコリー", fx = (P, st) => (x) => x.fx(x[P], st), P = (from, to, f = {}, o = {}) => ({ k: "pick", from, n: 1, may: false, to, f, ...o });
const mt = (x, p = "A") => { const s = x[p].st(); return s.z.mana.filter((i) => s.cards[i].tap).length; };
const tt = (n) => (x) => { const s = x.A.st(); return x.A.S().useTT(s.z.battle.find((i) => s.cards[i].n.includes(n))); };
const ME = "日曜日よりの使者 メーテル", PR = "結晶龍 プロタゴニスト", AM = "魔素縫合 アモデゴラス", LE = "芸魔獅子 レオジンロ／♪限りなく 透明に近い このワタシ", IW = "一なる伝印 イワシモンズ", draw = (P, n = 1) => fx(P, [{ k: "draw", n, may: false, upTo: false }]);
export default [
  { q: 40219, t: "メーテル＋相手のアモデゴラス：自分のターンの2枚目は、メーテルを先に使える", A: { battle: [ME], hand: [] }, B: { battle: [AM] }, go: [draw("A"), draw("A")], a: ["no", YES, F], end: (a) => (console.log(a.h.length, a.g.length, a.m.length), a.h.length === 2 && a.g.length === 1 && a.m.length === 0), v: 1 },
  { q: 40219.1, t: "メーテルを使わなければ、2枚目はマナへ", A: { battle: [ME], hand: [] }, B: { battle: [AM] }, go: [draw("A"), draw("A")], a: ["no", "no"], end: (a) => (console.log(a.h.length, a.g.length, a.m.length), a.h.length === 1 && a.m.length === 1), v: 1 },
  { q: 39130, t: "プロタゴニスト＋メーテル：1枚目は、どちらか片方だけ", A: { battle: [PR, ME], hand: X(5, J) }, go: [draw("A")], end: (a) => (console.log(a.h.length, a.g.length), a.h.length === 6 && a.g.length === 0), v: 1 },
  { q: 39964, t: "玄渦：ブラックルシファーの置き換えは使えない", A: { battle: ["暗黒導師ブラックルシファー"], grave: ["悪魔神ドルバロム"] }, B: { battle: ["封鎖の誓い 玄渦"] }, go: ["b:kill 暗黒導師"], a: [YES, "ドルバロム"], end: (a) => (console.log(a.g, a.h), a.g.length === 2 && a.b.length === 0), v: 1 },
  { q: 44200, t: "レオジンロ：自分の墓地が空なら、相手の墓地から3枚戻す", A: { hand: [LE] }, B: { grave: [J, BS, F] }, go: ["put 芸魔獅子"], end: (a, b) => (console.log(b.g), b.g.length === 0), v: 1 },
  { q: 39756, t: "アマデウス：グレンモルトとグレンモルト「王」は同じ名前", A: { hand: ["黒神龍アマデウス／「ぼくだって!決闘者なんだ」"], mana: ["龍覇 グレンモルト", N("二刀龍覇 グレンモルト")] }, go: ["put 黒神龍"], end: (a) => no(a.b, "アマデウス"), v: 1 },
  { q: 39756.1, t: "アマデウス：ちがう名前だけなら破壊されない", A: { hand: ["黒神龍アマデウス／「ぼくだって!決闘者なんだ」"], mana: ["龍覇 グレンモルト", "龍覇 サソリス"] }, go: ["put 黒神龍"], end: (a) => has(a.b, "アマデウス"), v: 1 },
  { q: 42474, t: "モンジロー：《トロン》がいれば《ドンジャングルS7》を出せる（ルビ）", A: { battle: ["あるまじきモンジロー", "トロン"], mana: ["ドンジャングルS7"] }, go: ["end"], a: ["ドンジャングル", "no"], end: (a) => has(a.b, "ドンジャングル"), v: 1 },
  { q: 44103, t: "ハードコアで《レオ》：Napo獅子（ルビにレオ）の能力も無視", A: { hand: ["神聖龍 エモーショナル・ハードコア"], grave: ["レオ"] }, B: { battle: [N("Napo獅子")] }, go: ["put 神聖龍"], a: ["効果 2"], end: (a, b, x) => { const s = x.B.st(); return x.B.S().sIg(s.cards[s.z.battle[0]]) > 0; }, v: 1 },
  { q: 43918, t: "ヴァル・ボルシャック：1体目に同期の妖精を選べば、2体目は自由", A: { hand: ["飛ぶ革命 ヴァル・ボルシャック"] }, B: { battle: ["同期の妖精／ド浮きの動悸", J] }, go: ["put 飛ぶ革命"], a: ["効果 1", "相:同期", "効果 1", "相:ジェニー"], end: (a, b) => (console.log(b.b), b.b.filter((n) => n.startsWith("↷")).length === 2), v: 1 },
  { q: 43918.1, t: "ヴァル・ボルシャック：1体目は同期の妖精から", A: { hand: ["飛ぶ革命 ヴァル・ボルシャック"] }, B: { battle: ["同期の妖精／ド浮きの動悸", J] }, go: ["put 飛ぶ革命"], a: ["効果 1", "相:ジェニー"], end: (a, b) => (console.log(b.b), !b.b.includes("↷" + J) || b.b.some((n) => n.startsWith("↷同期"))), v: 1 },
];
