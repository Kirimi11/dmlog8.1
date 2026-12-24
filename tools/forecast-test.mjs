// 週間使用率の予想（src/metaForecast.js）：先週のグラフを土台に、前の週までの差から学ぶ
import fs from "node:fs";
import { forecastGraph, replayForecast, buildGraphs, explainForecast, scoreSnapshots, overlap, FC } from "../src/metaForecast.js";
import { cleanWeeks, newWeekEntries } from "../src/metaAuto.js";
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK " : "NG ") + m), c || ng++);
const near = (a, b, e = 0.01) => Math.abs(a - b) < e;
const wk = (i) => {
  const d = new Date(Date.UTC(2026, 0, 5 + 7 * i));
  return d.toISOString().slice(0, 10);
};
const toMeta = (list) => list.flatMap((w, i) => Object.entries(w).map(([deckType, percentage]) => ({ weekKey: wk(i), deckType, percentage })));

// 名前
{
  const g = buildGraphs(toMeta([{ "4cドギラゴン王道": 20, "4Cドギラゴン王道": 10, 生徒会組: 10, ゴルギーオージャー: 60 }, { "4cドギラゴン王道": 30, アナカラー生徒会: 9, ゴルギー: 61 }]), [
    { deckType: "ゴルギー", aliases: ["ゴルギーオージャー"] },
  ]);
  const a = g.weeks[0].share;
  ok(near(a[g.keyOf("4Cドギラゴン王道")], 30) && near(a[g.keyOf("ゴルギー")], 60), "表記ゆれと図鑑の別名は1つにまとめる");
  ok(g.keyOf("生徒会組") === g.keyOf("アナカラー生徒会") && g.nameOf(g.keyOf("生徒会組")) === "アナカラー生徒会", "呼び名だけ変わったデッキは続きとして見る");
  const d = buildGraphs(toMeta([{ 生徒会組: 10, X: 90 }, { トリーヴァ系生徒会組: 9, X: 91 }]), [{ deckType: "生徒会組", distinct: ["トリーヴァ系生徒会組"] }]);
  ok(d.keyOf("生徒会組") !== d.keyOf("トリーヴァ系生徒会組"), "「統合しない」と決めた名前は分けたまま");
}
// 数が足りない・古い
ok(forecastGraph([], [], wk(3)) === null, "グラフがなければ null（自分の記録の予想に切りかわる）");
{
  const f = forecastGraph([], toMeta([{ A: 60, B: 40 }]), wk(1));
  ok(near(f.rows[0].predicted, 60) && f.avg === null && f.confidence === "低", "1週だけなら先週と同じ");
  ok(forecastGraph([], toMeta([{ A: 60, B: 40 }]), wk(12)) === null, "古すぎるグラフは使わない");
}
// 後の週を見ない
{
  const base = [{ A: 50, B: 50 }, { A: 40, B: 60 }, { A: 45, B: 55 }, { A: 30, B: 70 }];
  const f1 = forecastGraph([], toMeta(base), wk(3));
  const f2 = forecastGraph([], toMeta([...base.slice(0, 3), { A: 99, C: 1 }]), wk(3));
  ok(JSON.stringify(f1.rows) === JSON.stringify(f2.rows), "その週とそのあとのグラフを変えても、予想は変わらない");
  const h = replayForecast([], toMeta(base)).history.find((x) => x.weekKey === wk(3));
  ok(near(h.pred.a, f1.rows.find((r) => r.name === "A").predicted), "あとから作り直した予想は、その時に出す予想と同じ");
}
// 毎週少しずつ増え続けるデッキ：差から学んで、先週と同じより当たる。はじめは強く動かさない
{
  const w = Array.from({ length: 16 }, (_, i) => ({ 伸びる: 10 + 3 * i, 減る: 60 - 3 * i, 他: 30 }));
  const r = replayForecast([], toMeta(w));
  const last = r.history.slice(-3);
  ok(r.history.slice(0, 3).every((h) => h.strengths.habit === 0), "週数が少ない間は、デッキごとの補正を使わない");
  ok(last.every((h) => h.overlap > h.lastOverlap + 0.5), `同じ向きの外れが続けば、次の予想に効く（${last.map((h) => `${h.lastOverlap.toFixed(1)}→${h.overlap.toFixed(1)}`).join("・")}）`);
  ok(last.every((h) => h.pred["伸びる"] <= h.actual["伸びる"] + 0.5), "行きすぎない（二重に効かない）");
}
// 横ばいに小さなゆれだけ：振れ続けない
{
  const w = Array.from({ length: 30 }, (_, i) => ({ A: 40 + (i % 2 ? 2 : -2), B: 35, C: 25 + (i % 2 ? -2 : 2) }));
  const h = replayForecast([], toMeta(w)).history.slice(-8);
  ok(h.every((x) => Math.abs(x.pred.a - 40) <= 2.1), "行ったり来たりするデッキで、予想の振れが実際より大きくならない");
}
// 自分の記録：外れるなら使わない
{
  const w = Array.from({ length: 10 }, () => ({ A: 60, B: 40 }));
  const ms = Array.from({ length: 10 }, (_, i) => Array.from({ length: 10 }, () => ({ opponentDeck: "Z", date: wk(i) + "T03:00:00Z" }))).flat();
  const f = forecastGraph(ms, toMeta(w), wk(10));
  ok(f.strengths.own === 0 && !f.rows.some((r) => r.name === "Z"), "グラフとちがう自分の記録は混ぜない");
}
// 保存しておいた予想（前の形のまま）を読める
{
  const f = forecastGraph([], toMeta([{ A: 50, B: 50 }, { A: 50, B: 50 }, { A: 40, B: 60 }]), wk(3));
  const s = scoreSnapshots([{ weekKey: wk(2), madeAt: "x", rows: [{ name: "A", predicted: 70 }, { name: "B", predicted: 30 }] }, { weekKey: wk(9), rows: [] }, null].filter(Boolean), f.history, f.keyOf);
  ok(near(s[wk(2)], 70) && Object.keys(s).length === 1, "前に保存した予想も照合できる");
  ok(explainForecast(f).every((t) => typeof t === "string" && t.length < 140), "直した内容を言葉で出す");
}
// 本物のグラフ（一緒に公開している週だけ）：先週と同じから離れて悪くならない（週が少なく、差は誤差の中。くわしい比べは docs/features/predict.md）
{
  const weeks = cleanWeeks(JSON.parse(fs.readFileSync("public/meta-shares.json", "utf8")));
  const meta = newWeekEntries(weeks, { profiles: [], meta: [], done: [] }).entries;
  const h = replayForecast([], meta).history.filter((x, i) => i >= 1 && x.gap === 1);
  const m = (f) => h.reduce((a, x) => a + f(x), 0) / h.length;
  ok(h.length >= 4 && m((x) => x.overlap) >= m((x) => x.lastOverlap) - 0.3, `本物の${h.length}週：先週と同じ ${m((x) => x.lastOverlap).toFixed(2)}% → ${m((x) => x.overlap).toFixed(2)}%`);
}
ok(Object.values(FC.grid).every((l) => near(l.reduce((a, [, p]) => a + p, 0), 1)) && overlap({ a: 100 }, { a: 100 }) === 100, "候補の重みの合計は1");
console.log(ng ? `NG ${ng}` : "OK すべて");
process.exit(ng ? 1 : 0);
