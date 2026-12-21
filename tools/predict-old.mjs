// 2026-12-21 までの予測の計算（BattleRecord.jsx から写した、前のやり方）。精度を比べる道具 tools/predict-backtest.mjs だけが使う。
// 画面ではもう使わない。
export function toDateInputValue(iso) {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

export function getWeekStart(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0=Sun
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function getWeekKey(dateStr) {
  return toDateInputValue(getWeekStart(new Date(dateStr)).toISOString());
}

// 週ごとの相手デッキ件数を作る。自分の記録は1戦=1件、外部の使用率データは割合を擬似的な20件に直して合算する
function buildWeeklyCounts(matches, externalMeta) {
  const EXT_N = 20;
  const weeks = {};
  const add = (wk, deck, c) => {
    if (!weeks[wk]) weeks[wk] = { n: 0, counts: {} };
    weeks[wk].counts[deck] = (weeks[wk].counts[deck] || 0) + c;
    weeks[wk].n += c;
  };
  (matches || []).forEach((m) => {
    const deck = (m.opponentDeck || "").trim();
    if (!deck) return;
    add(getWeekKey(m.date), deck, 1);
  });
  const extTotals = {};
  (externalMeta || []).forEach((e) => {
    extTotals[e.weekKey] = (extTotals[e.weekKey] || 0) + e.percentage;
  });
  (externalMeta || []).forEach((e) => {
    const tot = extTotals[e.weekKey] || 100;
    add(e.weekKey, e.deckType, (e.percentage / tot) * EXT_N);
  });
  return weeks;
}

// 相手デッキの使用率(母数)を予想する。
// 週ごとの相手デッキ割合に対し、直近の週ほど重く見た「水準」に、週ごとの増減の勢い(傾き)を上限つきで足して予想する。
// 記録のない週があっても、最後に記録がある週からの空白の長さを加味して(勢いを延ばしすぎず)計算する。
// opts.trendScale: 勢いの反映の強さ(過去の予想の検証で自動調整)、opts.bias: デッキごとの補正(pt)、
// opts.excludeTarget: 目標週のデータを使わない(過去の予想の検証用)
export function forecastMetaShares(matches, externalMeta, targetWeekKey, opts = {}) {
  const trendScale = opts.trendScale == null ? 1 : opts.trendScale;
  const bias = opts.bias || {};
  const DECAY = 0.6; // 1週古くなるごとの重み
  const WINDOW = 12; // 目標週からさかのぼって使う週数
  const MS_WEEK = 7 * 24 * 60 * 60 * 1000;
  const weeks = buildWeeklyCounts(matches, externalMeta);
  const maxIdx = opts.excludeTarget ? -1 : 0;

  const target = new Date(targetWeekKey + "T00:00:00").getTime();
  const idxOf = (k) => Math.round((new Date(k + "T00:00:00").getTime() - target) / MS_WEEK);
  const keys = Object.keys(weeks)
    .filter((k) => idxOf(k) <= maxIdx && idxOf(k) > -WINDOW)
    .sort();
  if (keys.length === 0) return null;

  const pts = keys.map((k) => {
    const t = idxOf(k);
    const n = weeks[k].n;
    const share = {};
    Object.keys(weeks[k].counts).forEach((d) => {
      share[d] = weeks[k].counts[d] / n;
    });
    return { k, t, n, share, w: Math.pow(DECAY, -t) * Math.min(n, 30) };
  });
  const sumW = pts.reduce((a, p) => a + p.w, 0);
  const tc = pts.reduce((a, p) => a + p.w * p.t, 0) / sumW;
  const sxx = pts.reduce((a, p) => a + p.w * (p.t - tc) * (p.t - tc), 0);
  const horizon = Math.max(0, -tc);
  const decks = Array.from(new Set(pts.flatMap((p) => Object.keys(p.share))));
  const lastPt = pts[pts.length - 1];

  const raw = decks.map((d) => {
    const mean = pts.reduce((a, p) => a + p.w * (p.share[d] || 0), 0) / sumW;
    let slope = 0;
    if (pts.length >= 3 && sxx > 0) {
      slope =
        pts.reduce((a, p) => a + p.w * (p.t - tc) * ((p.share[d] || 0) - mean), 0) / sxx;
    }
    // 勢いの延ばしすぎを防ぐ：延長は最大2週分・半分に割り引き、変化量は±15ptまで
    const adj = Math.max(-0.15, Math.min(0.15, 0.5 * slope * Math.min(horizon, 2) * trendScale));
    const pred = Math.max(0, mean + adj + (bias[d] || 0) / 100);
    return { name: d, pred, last: lastPt.share[d] || 0, slope };
  });
  const sumPred = raw.reduce((a, r) => a + r.pred, 0) || 1;
  const rows = raw
    .map((r) => ({
      name: r.name,
      predicted: (r.pred / sumPred) * 100,
      last: r.last * 100,
      slope: r.slope * 100,
    }))
    .sort((a, b) => b.predicted - a.predicted);

  const totalN = pts.reduce((a, p) => a + p.n, 0);
  const gapWeeks = -lastPt.t;
  let confidence = "中";
  if (pts.length < 2 || totalN < 10 || gapWeeks >= 3) confidence = "低";
  else if (pts.length >= 4 && totalN >= 40 && gapWeeks <= 1) confidence = "高";
  return { rows, weeksUsed: pts.length, totalN: Math.round(totalN), gapWeeks, lastWeekKey: lastPt.k, confidence };
}

// ある週の実際の使用率(%)。データが少ない週(8件未満)は null
export function actualWeekShares(matches, externalMeta, weekKey) {
  const w = buildWeeklyCounts(matches, externalMeta)[weekKey];
  if (!w || w.n < 8) return null;
  const share = {};
  Object.keys(w.counts).forEach((d) => {
    share[d] = (w.counts[d] / w.n) * 100;
  });
  return share;
}

// 予想と実際の重なり(%)。100に近いほど的中
export function overlapPct(predRows, actual) {
  const pred = {};
  predRows.forEach((r) => {
    pred[r.name] = r.predicted;
  });
  const names = new Set([...Object.keys(pred), ...Object.keys(actual)]);
  let sum = 0;
  names.forEach((n) => {
    sum += Math.min(pred[n] || 0, actual[n] || 0);
  });
  return sum;
}

// 過去の週について「その週より前のデータだけで予想 → 実際と照合」を繰り返し、
// 勢いの反映の強さを調整する。さらに保存した予想と実際のずれから、デッキごとの補正値も学ぶ。
export function calibrateForecast(matches, externalMeta, snapshots, currentWeekKey) {
  const weeks = buildWeeklyCounts(matches, externalMeta);
  const finished = Object.keys(weeks)
    .filter((k) => k < currentWeekKey && weeks[k].n >= 8)
    .sort()
    .slice(-10);
  const scales = [0, 0.5, 1, 1.5];
  const sums = {};
  const counts = {};
  scales.forEach((sc) => {
    sums[sc] = 0;
    counts[sc] = 0;
  });
  finished.forEach((wk) => {
    const actual = actualWeekShares(matches, externalMeta, wk);
    if (!actual) return;
    scales.forEach((sc) => {
      const fc = forecastMetaShares(matches, externalMeta, wk, { trendScale: sc, excludeTarget: true });
      if (!fc) return;
      sums[sc] += overlapPct(fc.rows, actual);
      counts[sc] += 1;
    });
  });
  const nBack = counts[1];
  let trendScale = 1;
  let avgOverlap = null;
  let baselineOverlap = null;
  if (nBack >= 2) {
    let best = 1;
    let bestAvg = -1;
    scales.forEach((sc) => {
      const avg = sums[sc] / counts[sc];
      if (avg > bestAvg + 1e-9) {
        bestAvg = avg;
        best = sc;
      }
    });
    trendScale = 1 + (best - 1) * Math.min(1, nBack / 4);
    avgOverlap = bestAvg;
    baselineOverlap = sums[0] / counts[0];
  }

  // 保存した予想と実際の比較
  const diffSum = {};
  const diffCnt = {};
  const snapshotResults = [];
  (snapshots || []).forEach((sn) => {
    if (sn.weekKey >= currentWeekKey) return;
    const actual = actualWeekShares(matches, externalMeta, sn.weekKey);
    if (!actual) return;
    const pred = {};
    sn.rows.forEach((r) => {
      pred[r.name] = r.predicted;
    });
    const names = new Set([...Object.keys(pred), ...Object.keys(actual)]);
    names.forEach((n) => {
      diffSum[n] = (diffSum[n] || 0) + ((actual[n] || 0) - (pred[n] || 0));
      diffCnt[n] = (diffCnt[n] || 0) + 1;
    });
    snapshotResults.push({
      weekKey: sn.weekKey,
      overlap: overlapPct(sn.rows, actual),
    });
  });
  const bias = {};
  Object.keys(diffSum).forEach((n) => {
    if (diffCnt[n] >= 2) {
      bias[n] = Math.max(-5, Math.min(5, 0.5 * (diffSum[n] / diffCnt[n])));
    }
  });
  return { trendScale, bias, backtestWeeks: nBack, avgOverlap, baselineOverlap, snapshotResults };
}


const CATEGORY_ADVANTAGE = { アグロ: "ソリティア", ソリティア: "コントロール", コントロール: "アグロ" };

// 前の「次回の使用候補」の相手の傾向：平日は前日、土日は直近1週間（なければ4週間→全期間）＋今週の取りこんだ使用率（20戦ぶん）
export function oldOppFreq(matches, externalMeta, now, extAvailable = () => true) {
  const nowD = new Date(now);
  const isWeekend = nowD.getDay() === 0 || nowD.getDay() === 6;
  const past = (matches || []).filter((m) => new Date(m.date).getTime() < now && (m.opponentDeck || "").trim());
  let recentOpp;
  if (isWeekend) {
    const cutoff = now - 7 * 864e5;
    recentOpp = past.filter((m) => new Date(m.date).getTime() >= cutoff);
  } else {
    const y = new Date(now);
    y.setDate(nowD.getDate() - 1);
    const key = toDateInputValue(y.toISOString());
    recentOpp = past.filter((m) => toDateInputValue(m.date) === key);
  }
  if (recentOpp.length === 0) {
    const cutoff = now - 28 * 864e5;
    recentOpp = past.filter((m) => new Date(m.date).getTime() >= cutoff);
  }
  if (recentOpp.length === 0) recentOpp = past;
  const oppFreq = {};
  recentOpp.forEach((m) => {
    const d = m.opponentDeck.trim();
    oppFreq[d] = (oppFreq[d] || 0) + 1;
  });
  const wk = toDateInputValue(getWeekStart(new Date(now)).toISOString());
  const ext = (externalMeta || []).filter((e) => e.weekKey === wk && extAvailable(e));
  if (ext.length > 0) {
    const tot = ext.reduce((s, e) => s + e.percentage, 0) || 100;
    ext.forEach((e) => {
      oppFreq[e.deckType] = (oppFreq[e.deckType] || 0) + (e.percentage / tot) * 20;
    });
  }
  return oppFreq;
}

// 前の相性の見込み：記録した勝率そのまま（自分の記録＋取りこんだ相性。両方向をまとめる）→ 似たデッキ → 型の三すくみ → 50%
export function oldMatchupLookup(matches, externalMatchups, categories = {}, similars = {}) {
  const pm = {};
  const add = (my, opp, win, lose) => {
    if (!my || !opp || my === opp) return;
    const [a, b] = [my, opp].sort();
    const k = a + "||" + b;
    if (!pm[k]) pm[k] = { a, b, aw: 0, al: 0 };
    if (my === a) {
      pm[k].aw += win;
      pm[k].al += lose;
    } else {
      pm[k].aw += lose;
      pm[k].al += win;
    }
  };
  (matches || []).forEach((m) => {
    const my = (m.myDeck || "").trim();
    const op = (m.opponentDeck || "").trim();
    if (m.result === "win") add(my, op, 1, 0);
    else if (m.result === "lose") add(my, op, 0, 1);
  });
  (externalMatchups || []).forEach((e) => add((e.myDeck || "").trim(), (e.opponentDeck || "").trim(), +e.win || 0, +e.lose || 0));
  const look = {};
  Object.values(pm).forEach((p) => {
    const d = p.aw + p.al;
    const ra = d > 0 ? (p.aw / d) * 100 : 0;
    (look[p.a] = look[p.a] || {})[p.b] = ra;
    (look[p.b] = look[p.b] || {})[p.a] = d > 0 ? 100 - ra : 0;
  });
  const est = (my, opp) => {
    const k = look[my] && look[my][opp];
    if (k != null) return k;
    const sim = similars[opp];
    if (sim && sim.length) {
      const ks = sim.map((s) => look[my] && look[my][s]).filter((r) => r != null);
      if (ks.length) return ks.reduce((a, b) => a + b, 0) / ks.length;
    }
    const mc = categories[my];
    const oc = categories[opp];
    if (mc && oc) {
      if (CATEGORY_ADVANTAGE[mc] === oc) return 60;
      if (CATEGORY_ADVANTAGE[oc] === mc) return 40;
    }
    return 50;
  };
  return est;
}
