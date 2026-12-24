// 週間使用率の予想を過去の週で確かめる：その週より前のグラフ・記録・名前だけで予想 → その週のグラフと照合。
// 使い方：node tools/forecast-backtest.mjs <DmLogの書き出しJSON> [使用率のJSON（public/meta-shares.json の形）] [--v]
// 比べる物：先週と同じ（2週先は2週前と同じ）／前の作り方（tools/predict-old.mjs）／今（src/metaForecast.js）
import fs from "node:fs";
import { forecastGraph, buildGraphs, overlap } from "../src/metaForecast.js";
import { cleanWeeks, newWeekEntries } from "../src/metaAuto.js";
import { forecastMetaShares, calibrateForecast } from "./predict-old.mjs";
const args = process.argv.slice(2);
const [file, shares = "public/meta-shares.json"] = args.filter((a) => !a.startsWith("--"));
if (!file) {
  console.log("使い方：node tools/forecast-backtest.mjs <書き出しJSON> [使用率のJSON]");
  process.exit(2);
}
const d = JSON.parse(fs.readFileSync(file, "utf8"));
const profiles = d.deckProfiles || [];
const mine = d.externalMetaShares || [];
const meta = [...mine, ...newWeekEntries(cleanWeeks(JSON.parse(fs.readFileSync(shares, "utf8"))), { profiles, meta: mine, done: [] }).entries];
const g = buildGraphs(meta, profiles);
const ks = g.weeks.map((w) => w.weekKey);
const toKeys = (rows) => rows.reduce((p, r) => ((p[g.keyOf(r.name)] = (p[g.keyOf(r.name)] || 0) + r.predicted), p), {});
const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
for (const lag of [1, 2]) {
  const R = [];
  for (let t = 3; t < ks.length; t++) {
    const m = meta.filter((e) => e.weekKey <= ks[t - lag]);
    const ms = (d.matches || []).filter((x) => new Date(x.date) < new Date(ks[t] + "T00:00:00"));
    const act = g.weeks[t].share;
    const cal = calibrateForecast(ms, m, [], ks[t]);
    R.push({
      k: ks[t],
      last: overlap(g.weeks[t - lag].share, act),
      old: overlap(toKeys(forecastMetaShares(ms, m, ks[t], { trendScale: cal.trendScale, excludeTarget: true }).rows), act),
      now: overlap(toKeys(forecastGraph(ms, m, ks[t], { profiles }).rows), act),
    });
  }
  const line = (l, r) => console.log(`  ${l}（${r.length}週）：前の作り方 ${avg(r.map((x) => x.old))}%・先週と同じ ${avg(r.map((x) => x.last))}%・今 ${avg(r.map((x) => x.now))}%`);
  console.log(`■ ${lag}週先`);
  line("全部", R);
  line("前半", R.slice(0, 8));
  line("後半", R.slice(8));
  line("後ろの12週", R.slice(-12));
  if (args.includes("--v")) R.forEach((x) => console.log(`  ${x.k} 前${x.old.toFixed(1)} 先週${x.last.toFixed(1)} 今${x.now.toFixed(1)}`));
}
