// 12-28：どう出たかを見る、ほかの型のカード（出せない・召喚できない・ターンの終わり・使った時・自分で決める）。出し方は s-sumflag.mjs と同じ
import { F } from "./lib.mjs"; import { X } from "./n.mjs"; import { W, HC, nm } from "./s-sumflag.mjs";
const M = X(10, F), by = (t) => { const w = W.find((x) => x.t === t); if (!w) throw new Error(t); return w; };
// [見るカード, その盤面, 当たる出し方, 当たらない出し方, 当たったか(p：出す側, o：見る側, c：出すカード), 後の操作]
const T = [
  ["カクラリコ（山札へ）", { battle: ["カクラリコ"] }, ["効果で手札から出す", "革命チェンジ"], ["手札から召喚", "GR召喚", "無月の門", "ウラ・ニンジャ・ストライク", "跳次元召喚", "キリフダッシュ"], (p, o, c) => !nm(p.b, c)],
  ["洗脳センノー（出せない）", { battle: ["洗脳センノー"] }, ["効果で手札から出す", "Jチェンジ"], ["手札から召喚", "G・ゼロ", "GR召喚", "メクレイド", "無月の門", "跳次元召喚", "効果でコストを支払わずに召喚", "キリフダッシュ"], (p, o, c) => !nm(p.b, c)],
  ["死海竜（コストを支払わずに召喚できない）", { battle: ["死海竜ガロウズ・デビルドラゴン"] }, ["ウラ・ニンジャ・ストライク", "無月の門", "S・トリガー"], ["手札から召喚", "G・ゼロ", "効果で手札から出す", "GR召喚", "墓地から召喚"], (p, o, c) => !nm(p.b, c)],
  ["ギルザウルス（コストを支払わない召喚）", { battle: ["ハイドラ・ギルザウルス"], mana: M }, ["G・ゼロ", "無月の門", "効果でコストを支払わずに召喚", "ウラ・ニンジャ・ストライク"], ["手札から召喚", "効果で手札から出す", "キリフダッシュ", "J・O・E"], (p) => p.m.length < 10],
  ["百発人形マグナム（マナをタップしない）", { battle: ["百発人形マグナム"] }, ["G・ゼロ", "効果で手札から出す", "GR召喚", "跳次元召喚"], ["手札から召喚", "キリフダッシュ", "D・D・D"], (p, o, c, w) => p.g.filter((n) => !/カプセル|ホール/.test(n)).length > 0 || (/跳次元|GR/.test(w.t) && !p.b.length)],
  ["バサラ（侵略ZERO）", { hand: ["バサラ"] }, ["G・ゼロ", "効果で手札から出す", "無月の門"], ["手札から召喚", "GR召喚", "跳次元召喚", "キリフダッシュ"], (p, o) => nm(o.b, "バサラ"), ["end"], ["/^(する|出す|使う)/"]],
];
const ONLY = process.env.W ? process.env.W.split(",").map(Number) : null; let q = 0;
const AO = "切札混成 光隼 蒼斬丸", on = ({ A, B }) => { for (const P of [A, B]) for (const w of [P.w, P.w.top].filter(Boolean)) w.__dmlogFlags = { cost: 1, moves: 1 }; };
const cpuTurn = async ({ A, B, T }) => { A.S().endTurn(); await T.run(5); await T.run(60, () => A.st().oppAtk || (A.S().vsTurn === "me" && !B.fx())); };
export default T.flatMap(([t, ob, yes, no, hit, more = [], ans], ti) => [...yes, ...no].map((n, i) => {
  const w = by(n), c = w.card || w.c, me = { mana: M, ...w.me }, op = { ...ob, ...w.op }, h = i < yes.length;
  if (/ギルザウルス/.test(t)) me.mana = w.d || w.me.mana ? M.map((_, j) => ["予言者クルト", "アクア・ハルカス"][j % 2]) : M;
  if (w.d) op.battle = [...(op.battle || []), "予言者クルト"];
  if (/跳次元|キリフ|ニンジャ/.test(n)) me.mana = ["予言者クルト", "アクア・ハルカス", ...W[0].M];
  return { q: ++q, ti, t: `${n} × ${t}`, A: w.d ? op : me, B: w.d ? me : op, go: [...(w.go || ["atk 予言者クルト"]), ...more], [w.d ? "b" : "a"]: [...(w.a || []), ...(/ギルザウルス/.test(t) && w.d ? ["予言者クルト"] : [])], ...(ans ? { b: ans } : {}), end: (a, b) => hit(w.d ? b : a, w.d ? a : b, c, w) === h };
})).filter((s) => !ONLY || ONLY.includes(s.ti + 1)).concat(ONLY && !ONLY.includes(9) ? [] : [
  { q: 91, t: "CPU が蒼斬丸を使う（人の側にハッスル・キャッスル）", cpu: true, pre: (T) => on(T), A: { battle: [{ n: "CRY-S-MAX ジャオウガ", sick: 1 }], shield: [HC, F, F] }, B: { battle: ["創世竜 Drache der'Zen"], hand: [AO], mana: X(6, AO), shield: 5 }, go: ["atk ジャオウガ > 創世竜", ({ T }) => T.run(8)], end: (a, b) => nm(b.b, AO) },
  { q: 92, t: "人が蒼斬丸を使う（CPU の側にハッスル・キャッスル）", cpu: true, pre: (T) => on(T), A: { battle: ["青銅の鎧"], hand: [AO], mana: X(6, AO), shield: 5 }, B: { battle: ["ボルシャック・ドラゴン"], shield: [HC, F, F] }, a: ["宣:蒼斬丸"], go: [cpuTurn], end: (a, b, x) => /蒼斬丸》をコストを支払わずに召喚(?!（《我竜塔)/.test(x.all) && !a.m.includes("↷" + AO) },
]);
