// デュエリスト・デュエルメイト（DM25-EX4）
import { F } from "./lib.mjs";
const has = (l, s, n = 1) => l.filter((x) => x.includes(s)).length >= n, no = (l, s) => !l.some((x) => x.includes(s)), X = (n, s) => Array.from({ length: n }, () => s);
const PM = { payMana: true };
const BK = "戦略の芸術家、バンキッシュ", RD = "芸魔歩兵 ラダートキン", S1 = "♪得る知識 これは嫌いと 飢えとした", S2 = "♪英美なる トワイライトで 罰を強いた", GR = "ガロウズ・ランクマ", J = "解体人形ジェニー", AG = "アクア・ガード";
const ST = "沈黙の守護者、シュタイン", MG = "マガーオ", W1 = "「大人しく語られるだけの存在になりなさい」", W2 = "「終わった物語を再開するのは不毛です」", AL = "シャーロック・アルタモント";
const hz = (P) => P.S().live.current.z.hyper.map((i) => P.S().live.current.cards[i].n);
const leave = (nm) => (x) => x.fx(x.A, [{ k: "pick", from: "battle", n: 1, may: false, to: "hand", f: { type: "デュエリスト" } }]);
const linked = { n: RD, st: {} };
export default [
  { q: 48148, t: "デュエリスト：超次元ゾーンからコストを支払わずに召喚できる（各ターンに1度）", opt: PM, A: { battle: [BK], hyper: [RD, S1, S2], mana: X(2, AG) }, go: ["zuse 芸魔歩兵"], end: (a, b, x) => has(a.b, RD) && no(a.m, "↷") && hz(x.A).length === 2, v: 1 },
  { q: 48148.1, t: "デュエリスト：マナの枚数より大きいコストは使えない", opt: PM, A: { battle: [BK], hyper: [S1], mana: X(3, AG) }, go: ["zuse 得る知識"], end: (a, b, x) => hz(x.A).length === 1 && a.h.length === 0, v: 1 },
  { q: 48148.2, t: "デュエリスト：同じターンに2回は使えない", opt: PM, A: { battle: [BK], hyper: [RD, S1], mana: X(5, AG) }, go: ["zuse 芸魔歩兵", "zuse 得る知識"], end: (a, b, x) => has(a.b, RD) && hz(x.A).length === 1, v: 1 },
  { q: 48148.3, t: "同じ名前のデュエリストは、バトルゾーンに出せない", A: { battle: [BK], hand: [BK] }, go: ["use 戦略"], end: (a) => has(a.b, BK) && no(a.b.slice(1), BK) && has(a.h, BK), v: 1 },
  { q: 48137, t: "出し直したデュエリストの能力は、同じターンにもう1度使える", A: { battle: [BK], hyper: [RD, S1], mana: X(5, AG) }, go: ["zuse 芸魔歩兵", leave(BK), "use 戦略", "zuse 得る知識"], end: (a, b, x) => has(a.b, RD) && hz(x.A).length === 0, v: 1 },
  { q: 48146, t: "デュエルメイト呪文は、唱えた後デュエリストの下に置く", A: { battle: [BK], hyper: [S1], mana: X(5, AG), deck: X(6, J) }, go: ["zuse 得る知識"], end: (a, b, x) => has(a.b, "{" + S1) && a.h.length === 1 && a.g.length === 2, v: 1 },
  { q: 48141, t: "ムロクで唱えたデュエルメイト呪文は、デュエリストがいなければ超次元ゾーンに戻る", A: { battle: ["戦闘の天才 ムロク"], hyper: [S1], mana: X(5, AG), deck: X(6, J) }, go: ["zuse 得る知識"], end: (a, b, x) => hz(x.A).length === 1 && a.h.length === 1 && a.g.length === 2, v: 1 },
  { q: 48146.1, t: "バトルゾーンを離れたデュエルメイト・クリーチャーは、超次元ゾーンに戻る", A: { battle: [RD, BK] }, go: ["b:kill 芸魔歩兵"], end: (a, b, x) => hz(x.A).length === 1 && a.g.length === 0, v: 1 },
  { q: 48146.2, t: "デュエリストが離れたら、下のデュエルメイトも超次元ゾーンに戻る", A: { battle: [{ n: BK, under: [S1, S2] }] }, go: [leave(BK)], end: (a, b, x) => hz(x.A).length === 2 && a.h.length === 1, v: 1 },
  { q: 48143, t: "3枚目の呪文は、解決した後にリンクする", A: { battle: [{ n: ST, under: [W1] }, MG], hyper: [W2], mana: X(5, AG) }, B: { battle: [J, J] }, go: ["zuse 終わった物語"], end: (a, b) => has(a.b, AL) && no(a.b, MG + "、") && has(b.b, "↷", 2), v: 1 },
  { q: 48144, t: "マガーオの「選ばれない」は、リンクした後も続く", A: { battle: [{ n: ST, under: [W1, W2] }], hyper: [MG], mana: X(5, AG) }, go: ["zuse マガーオ", "b:kill シャーロック"], end: (a) => has(a.b, AL), v: 1 },
  { q: 48145, t: "リンクしたターンに攻撃できる", A: { battle: [{ n: BK, under: [S1, S2] }], hyper: [RD], mana: X(5, AG), hand: ["フェアリー・ライフ"] }, go: ["zuse 芸魔歩兵", "atk 芸魔廻竜"], a: ["ライフ"], end: (a, b) => has(a.b, GR) && b.s.length === 3, v: 1 },
  { q: 48140, t: "離れるかわりにデュエリストを破壊", A: { battle: [{ n: BK, under: [S1, S2] }, RD] }, go: [(x) => x.A.S().change("点検", () => {}), "b:kill 芸魔廻竜"], end: (a) => has(a.b, GR) && has(a.g, BK), v: 1 },
  { q: 48138, t: "デュエリストがなければ、3枚とも超次元ゾーンに戻る", A: { battle: [{ n: BK, under: [S1, S2] }, RD] }, go: [(x) => x.A.S().change("点検", () => {}), leave(BK), "b:kill 芸魔廻竜"], end: (a, b, x) => a.b.length === 0 && hz(x.A).length === 3 && a.g.length === 0, v: 1 },
  { q: 48136, t: "エレメントを出す効果で、デュエリストを出せる", A: { hand: [BK, "氷柱と炎弧の決断"] }, go: ["spell 氷柱"], a: ["＋3", "＋3", "バンキッシュ"], end: (a) => has(a.b, "バンキッシュ"), v: 1 },
];
