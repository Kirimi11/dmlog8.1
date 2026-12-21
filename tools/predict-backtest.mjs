// 予測の精度を、自分の記録で確かめる（前のやり方と、新しいやり方 src/predict.js を比べる）。2026-12-21
// 使い方：node tools/predict-backtest.mjs <DmLogの書き出しJSON> [--tune]
//   その日より前の記録だけで予想 → その日の実際の結果と照合、を全部の日でくり返す。
//   --tune：前半の日で重さの数（PRED）を選び、後半の日で確かめる（選んだ数を表示）。
// 見る数：
//   相性の当たり（Brier：0 に近いほど良い。何も分からないときは 0.25）・勝ち負けの的中率
//   相手デッキの分布の重なり（%）：予想した分布とその日の実際の相手の重なり
//   期待勝率のずれ（pt）：その日使ったデッキの「期待勝率」と、その日の実際の勝率の差
import fs from "node:fs";
import { fitMatchupModel, forecastOpponents, backtest, PRED, canonDeck } from "../src/predict.js";
import { oldOppFreq, oldMatchupLookup, forecastMetaShares, actualWeekShares, overlapPct, calibrateForecast } from "./predict-old.mjs";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
if (!file) {
  console.log("使い方：node tools/predict-backtest.mjs <書き出しJSON> [--tune]");
  process.exit(2);
}
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const matches = data.matches || [];
const xm = data.externalMatchups || [];
const em = data.externalMetaShares || [];
const categories = {};
const similars = {};
(data.deckProfiles || []).forEach((p) => {
  if (p.deckType && p.category) categories[p.deckType.trim()] = p.category;
  if (p.deckType && Array.isArray(p.similarDecks) && p.similarDecks.length) similars[p.deckType.trim()] = p.similarDecks;
});
const extAvail = (now) => (e) => new Date(e.weekKey + "T00:00:00").getTime() + 7 * 864e5 <= now;

const oldPredictor = (before, now) => {
  const est = oldMatchupLookup(before, xm, categories, similars);
  const f = oldOppFreq(before, em, now, extAvail(now));
  const tot = Object.values(f).reduce((a, b) => a + b, 0) || 1;
  return { rate: (a, b) => est(a.trim(), b.trim()) / 100, dist: Object.entries(f).map(([name, w]) => ({ name, share: w / tot })) };
};
const base = { externalMatchups: xm, externalMeta: em, categories, similars };
const newPredictor = (params) => (before, now) => {
  const P = { ...PRED, extLagDays: 7, ...params };
  const model = fitMatchupModel(before, { ...base, now, params: P });
  const dist = forecastOpponents(before, { ...base, now, params: P });
  return { rate: (a, b) => model.rate(a, b).p, dist };
};
// いつも同じ勝率（自分の通算勝率）と言うだけの比べもの
const flatPredictor = (before, now) => {
  const w = before.filter((m) => m.result === "win").length;
  const l = before.filter((m) => m.result === "lose").length;
  return { rate: () => (w + 1) / (w + l + 2), dist: [{ name: "", share: 1 }] };
};

const days = Array.from(new Set(matches.filter((m) => m.myDeck && m.opponentDeck).map((m) => new Date(new Date(m.date).getTime() + 9 * 3600e3).toISOString().slice(0, 10)))).sort();
const cut = days[Math.floor(days.length * 0.55)];
const show = (label, r) =>
  console.log(
    `${label}：${r.days}日・${r.games}戦／相性 Brier ${r.brier.toFixed(4)}・的中 ${(r.acc * 100).toFixed(1)}%・logloss ${r.logloss.toFixed(4)}／相手の分布の重なり ${(r.distOverlap * 100).toFixed(1)}%／期待勝率のずれ ${r.expErr == null ? "-" : (r.expErr * 100).toFixed(1) + "pt"}`
  );

const weekKeys = Array.from(new Set([...matches.map((m) => {
  const d = new Date(m.date);
  const day = d.getDay();
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
  d.setHours(0, 0, 0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}), ...em.map((e) => e.weekKey)])).sort();
function weeklyEval(pp) {
let so = 0, sn = 0, k = 0;
const wkRows = [];
weekKeys.forEach((wk, i) => {
  if (i < 3) return;
  const act = actualWeekShares(matches, em, wk);
  if (!act) return;
  const start = new Date(wk + "T00:00:00").getTime();
  // 前のやり方は「その週より前のデータだけ」で予想（画面の検証と同じ）。勢いの強さもその時点で調整
  const prevMatches = matches.filter((m) => new Date(m.date).getTime() < start);
  const prevEm = em.filter((e) => e.weekKey < wk);
  const cal = calibrateForecast(prevMatches, prevEm, [], wk);
  const fo = forecastMetaShares(prevMatches, prevEm, wk, { trendScale: cal.trendScale, excludeTarget: true });
  const fn = forecastOpponents(prevMatches, { externalMeta: prevEm, now: start, params: { ...PRED, extLagDays: 0, ...pp } });
  if (!fo || !fn.length) return;
  const o = overlapPct(fo.rows, act);
  const actC = {};
  Object.entries(act).forEach(([n, v]) => (actC[canonDeck(n)] = (actC[canonDeck(n)] || 0) + v));
  const nn = {};
  fn.forEach((r) => (nn[canonDeck(r.name)] = (nn[canonDeck(r.name)] || 0) + r.share * 100));
  let on = 0;
  Object.keys(actC).forEach((c) => (on += Math.min(actC[c], nn[c] || 0)));
  so += o;
  sn += on;
  k++;
  wkRows.push(`${wk} 前${o.toFixed(0)}% 新${on.toFixed(0)}%`);
});
  return { k, avg: k ? sn / k : 0, oldAvg: k ? so / k : 0, rows: wkRows };
}

let params = {};
if (args.includes("--tune")) {
  // 前半で選ぶ：相性（Brier）と分布（重なり）は別々に選ぶ
  const grid = (key, vals, metric, better) => {
    let best = null;
    vals.forEach((v) => {
      const r = backtest(matches, { toDay: cut, skipDays: 10, predictor: newPredictor({ ...params, [key]: v }) });
      const sc = r[metric];
      if (best == null || better(sc, best.sc)) best = { v, sc };
    });
    params[key] = best.v;
    console.log(`  ${key} = ${best.v}（${metric} ${best.sc.toFixed(4)}）`);
  };
  const lower = (a, b) => a < b - 1e-6;
  const higher = (a, b) => a > b + 1e-6;
  console.log(`重さの数を前半（〜${cut}）で選ぶ：`);
  for (let round = 0; round < 2; round++) {
    grid("halfLifeDays", [30, 60, 90, 180, 9999], "brier", lower);
    grid("lambda", [0.5, 1, 2, 4, 8], "brier", lower);
    grid("pairK", [2, 4, 6, 10, 16], "brier", lower);
    grid("reverseW", [0, 0.3, 0.6, 1], "brier", lower);
    grid("extW", [0, 0.25, 0.5, 1], "brier", lower);
    grid("oppHalfLife", [3, 5, 10, 20, 40], "distOverlap", higher);
    grid("baseN", [0, 1, 3, 6, 12], "distOverlap", higher);
    grid("baseDays", [14, 30, 60, 120], "distOverlap", higher);
  }
  // 週ごとの予想（取りこんだ使用率の重さ）は週の予想の重なりで選ぶ
  const weekly = (pp) => weeklyEval(pp).avg;
  const gridW = (key, vals) => {
    let best = null;
    vals.forEach((v) => {
      const sc = weekly({ ...params, [key]: v });
      if (best == null || sc > best.sc + 1e-6) best = { v, sc };
    });
    params[key] = best.v;
    console.log(`  ${key} = ${best.v}（週の重なり ${best.sc.toFixed(1)}%）`);
  };
  for (let round = 0; round < 2; round++) {
    gridW("extN", [4, 8, 12, 20, 40]);
    gridW("extHalfLife", [5, 10, 20, 40]);
  }
}

console.log("\n■ 後半の日（重さを選ぶのに使っていない日）");
const late = { fromDay: cut };
show("前のやり方", backtest(matches, { ...late, predictor: oldPredictor }));
show("新しいやり方", backtest(matches, { ...late, predictor: newPredictor(params) }));
show("比べもの（通算勝率だけ）", backtest(matches, { ...late, predictor: flatPredictor }));
console.log("\n■ 全部の日（最初の10日を除く）");
show("前のやり方", backtest(matches, { skipDays: 10, predictor: oldPredictor }));
show("新しいやり方", backtest(matches, { skipDays: 10, predictor: newPredictor(params) }));
show("比べもの（通算勝率だけ）", backtest(matches, { skipDays: 10, predictor: flatPredictor }));

// 週ごとの使用率の予想（相手デッキ使用率の予想の画面）：前のやり方 forecastMetaShares と新しい forecastOpponents
console.log("\n■ 週ごとの相手デッキ使用率の予想（自分の記録＋取りこんだ使用率。週の始めに予想→その週の実際と照合）");

const wk = weeklyEval(params);
if (wk.k) console.log(`${wk.k}週：重なり 前のやり方 ${wk.oldAvg.toFixed(1)}% → 新しいやり方 ${wk.avg.toFixed(1)}%\n  ${wk.rows.join("／")}`);
if (Object.keys(params).length) console.log("\n選んだ数：" + JSON.stringify(params));
