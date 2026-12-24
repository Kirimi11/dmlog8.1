// 相手デッキ使用率（母数）の予想。予想したいのは「その週の田園補完計画のグラフ」（2026-12-24 作り直し）。
// 作り方：先週のグラフを土台にして、次の4つを「過去の週で当たりが良くなったぶんだけ」効かせる。
//   revert … 先週の増減の戻り（＋なら少し戻す、−なら勢いを延ばす）
//   fade   … 先週はじめて出た小さいデッキを弱める
//   own    … 自分の記録（直近2週の相手）を混ぜる（過去の週で良くなった時だけ）
//   habit  … デッキごとの外れぐせ（補正を入れる前の予想がいつも低い・高いぶん）を足す（過去の週で良くなった時だけ）
// 強さは毎週、前の週までの差だけで決め直す（新しい週ほど重い）。過去の週も同じ計算で作り直すので、アプリを開かなかった週も照合できる。
// 外れぐせは「補正を入れる前の予想」と実際の差から出す。入れた補正が次の週の差に混ざらないので、二重に効いたり振れ続けたりしない。
// 選び方と数字：docs/features/predict.md。テスト：tools/forecast-test.mjs
import { normName } from "./metaPaste.js";

const DAY = 864e5;
export const FC = {
  decay: 0.9, // 1週古い差の重み
  eta: 0.4, // 差（pt）を強さに変える速さ。小さいほどゆっくり動く
  small: 2, // fade をかける大きさ（%）未満
  habitK: 4, // 外れぐせを信じるのに要る週数の目安
  habitMax: 3, // 外れぐせの上限（pt）
  gate: ["own", "habit"], // 過去の週で当たりが良くなったと言えるまで 0 のままにする物
  gateWeeks: 4, // そのために要る週数
  gateGain: 1, // そのために要る差（新しい週ほど重い合計。pt）
  staleWeeks: 8, // これより古いグラフしかない時は使わない
  // 強さの候補と、はじめの重み（「効かせない」を重めにした控えめな数。2026-12-24 までの18週を見て決めた）
  grid: {
    revert: [[-0.2, 0.1], [0, 0.4], [0.1, 0.3], [0.2, 0.2]],
    fade: [[0, 0.4], [0.3, 0.4], [0.6, 0.2]],
    own: [[0, 0.5], [0.1, 0.5]],
    habit: [[0, 0.4], [0.3, 0.3], [0.6, 0.3]],
  },
};

const weekMs = (k) => new Date(k + "T00:00:00").getTime();
export const weeksBetween = (a, b) => Math.round((weekMs(b) - weekMs(a)) / (7 * DAY));

function normalize(p) {
  let t = 0;
  Object.keys(p).forEach((n) => {
    if (p[n] > 0) t += p[n];
    else delete p[n];
  });
  if (t > 0) Object.keys(p).forEach((n) => (p[n] *= 100 / t));
  return p;
}

// 2つの割合（%）の重なり。100 で完全に一致
export function overlap(a, b) {
  let s = 0;
  Object.keys(a).forEach((n) => {
    if (b[n]) s += Math.min(a[n], b[n]);
  });
  return s;
}

// 名前をまとめる：全角半角・大文字小文字・記号のちがい、図鑑の別名、週の途中で呼び名だけ変わったもの（生徒会組→アナカラー生徒会）
export function buildGraphs(externalMeta, profiles = []) {
  const own = new Set(profiles.map((p) => normName(p && p.deckType)));
  const alias = {};
  const apart = new Set();
  profiles.forEach((p) => {
    const c = normName(p && p.deckType);
    if (!c) return;
    (p.aliases || []).forEach((a) => {
      const k = normName(a);
      if (k && !own.has(k)) alias[k] = c;
    });
    (p.distinct || []).forEach((a) => {
      apart.add(`${c}\n${normName(a)}`);
      apart.add(`${normName(a)}\n${c}`);
    });
  });
  const raw = {};
  const shown = {};
  const byKey = {};
  profiles.forEach((p) => p && p.deckType && (byKey[normName(p.deckType)] = p.deckType.trim()));
  (externalMeta || []).forEach((e) => {
    if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(e.weekKey || "") || !(+e.percentage > 0)) return;
    const k0 = normName(e.deckType);
    if (!k0) return;
    const k = alias[k0] || k0;
    const w = (raw[e.weekKey] = raw[e.weekKey] || {});
    w[k] = (w[k] || 0) + +e.percentage;
    if (!shown[k] || e.weekKey >= shown[k].wk) shown[k] = { wk: e.weekKey, name: byKey[k] || String(e.deckType).trim() };
  });
  const weeks = Object.keys(raw)
    .sort()
    .map((weekKey) => ({ weekKey, share: raw[weekKey] }));

  // 呼び名だけ変わったもの：ある週に消えた大きいデッキと、同じ週に出た似た大きさのデッキの名前が、一方を含む。1つに決まる時だけ
  const parent = {};
  const root = (n) => {
    let x = n;
    while (parent[x]) x = parent[x];
    return x;
  };
  const core = (n) => n.replace(/(組|系)$/, "");
  for (let i = 1; i < weeks.length; i++) {
    const a = weeks[i - 1].share;
    const b = weeks[i].share;
    const born = Object.keys(b).filter((n) => !a[n] && b[n] >= 3);
    Object.keys(a)
      .filter((n) => !b[n] && a[n] >= 3 && core(n).length >= 3)
      .forEach((x) => {
        const hit = born.filter((y) => core(y).length >= 3 && (y.includes(core(x)) || x.includes(core(y))) && !apart.has(`${x}\n${y}`) && b[y] / a[x] > 0.5 && b[y] / a[x] < 2);
        if (hit.length !== 1) return;
        const rx = root(x);
        const ry = root(hit[0]);
        if (rx === ry) return;
        // 新しい週に使っている名前のほうへ寄せる
        if (shown[rx].wk > shown[ry].wk) parent[ry] = rx;
        else parent[rx] = ry;
      });
  }
  weeks.forEach((w) => {
    const s = {};
    Object.keys(w.share).forEach((n) => (s[root(n)] = (s[root(n)] || 0) + w.share[n]));
    w.share = normalize(s);
  });
  const keyOf = (n) => {
    const k = normName(n);
    return root(alias[k] || k);
  };
  return { weeks, keyOf, nameOf: (k) => (shown[k] ? shown[k].name : byKey[k] || k) };
}

// 自分の記録：その週が始まる前の2週間の相手
function ownShares(matches, weekKey, keyOf) {
  const t1 = weekMs(weekKey);
  const c = {};
  let n = 0;
  (matches || []).forEach((m) => {
    const d = (m.opponentDeck || "").trim();
    if (!d) return;
    const t = new Date(m.date).getTime();
    if (!(t < t1 && t >= t1 - 14 * DAY)) return;
    const k = keyOf(d);
    c[k] = (c[k] || 0) + 1;
    n++;
  });
  return n >= 8 ? { share: normalize(c), n } : null;
}

// 土台（先週のグラフ）に、戻り・小さい新顔・自分の記録を効かせる。補正を入れる前の予想
function basePred(prev, before, own, k) {
  const p = {};
  const names = new Set([...Object.keys(prev), ...(before ? Object.keys(before) : [])]);
  names.forEach((n) => {
    const l = prev[n] || 0;
    let v = before ? l - k.revert * (l - (before[n] || 0)) : l;
    if (before && !before[n] && l < FC.small) v *= 1 - k.fade;
    p[n] = v;
  });
  normalize(p);
  if (own && k.own > 0) {
    Object.keys(p).forEach((n) => (p[n] *= 1 - k.own));
    Object.keys(own.share).forEach((n) => (p[n] = (p[n] || 0) + k.own * own.share[n]));
  }
  return p;
}

function withHabit(p, habit, s) {
  if (!(s > 0)) return p;
  const q = { ...p };
  Object.keys(habit).forEach((n) => (q[n] = (q[n] || 0) + s * habit[n]));
  return normalize(q);
}

function learner() {
  const gain = {};
  const seen = {};
  Object.entries(FC.grid).forEach(([c, list]) => {
    gain[c] = list.map(() => 0);
    seen[c] = 0;
  });
  return {
    // いまの強さ：候補の平均（よく当たった候補ほど重い）
    strengths() {
      const out = {};
      Object.entries(FC.grid).forEach(([c, list]) => {
        if (FC.gate.includes(c) && (seen[c] < FC.gateWeeks || Math.max(...gain[c]) < FC.gateGain)) {
          out[c] = 0;
          return;
        }
        const w = list.map(([, prior], i) => prior * Math.exp(FC.eta * gain[c][i]));
        const t = w.reduce((a, b) => a + b, 0);
        out[c] = list.reduce((a, [v], i) => a + v * w[i], 0) / t;
      });
      return out;
    },
    // 候補ごとに、効かせない時より何 pt 当たったかを足す
    learn(c, scores) {
      seen[c]++;
      const zero = scores[FC.grid[c].findIndex(([v]) => v === 0)];
      gain[c] = gain[c].map((g, i) => FC.decay * g + (scores[i] - zero));
    },
  };
}

// 全部の週を古い順にたどる。各週：前の週までで予想 → 実際のグラフと照合 → 強さと外れぐせを直す。
// → { history: [{ weekKey, pred, actual, overlap（的中度）, lastOverlap（先週と同じと言った時）, strengths, gap }], weeks, graphs, strengths, habit }
export function replayForecast(matches, externalMeta, opts = {}) {
  const graphs = opts.graphs || buildGraphs(externalMeta, opts.profiles);
  const weeks = graphs.weeks.filter((w) => !opts.before || w.weekKey < opts.before);
  const L = learner();
  const res = {}; // デッキ → { s: 差の合計, n: 重み }
  let wsum = 0;
  const habitNow = () => {
    const h = {};
    Object.keys(res).forEach((n) => {
      const v = Math.max(-FC.habitMax, Math.min(FC.habitMax, res[n] / (wsum + FC.habitK)));
      if (Math.abs(v) >= 0.1) h[n] = v;
    });
    return h;
  };
  const history = [];
  for (let i = 1; i < weeks.length; i++) {
    const act = weeks[i].share;
    const prev = weeks[i - 1].share;
    const before = i >= 2 ? weeks[i - 2].share : null;
    const own = ownShares(matches, weeks[i].weekKey, graphs.keyOf);
    const k = L.strengths();
    const habit = habitNow();
    const p0 = basePred(prev, before, own, k);
    const pred = withHabit(p0, habit, k.habit);
    history.push({ weekKey: weeks[i].weekKey, pred, actual: act, overlap: overlap(pred, act), lastOverlap: overlap(prev, act), strengths: k, gap: weeksBetween(weeks[i - 1].weekKey, weeks[i].weekKey) });
    // 学ぶ
    const tryAll = (c) => FC.grid[c].map(([v]) => overlap(basePred(prev, before, own, { ...k, [c]: v }), act));
    if (before) {
      L.learn("revert", tryAll("revert"));
      L.learn("fade", tryAll("fade"));
    }
    if (own) L.learn("own", tryAll("own"));
    if (Object.keys(habit).length) L.learn("habit", FC.grid.habit.map(([v]) => overlap(withHabit(p0, habit, v), act)));
    Object.keys(res).forEach((n) => (res[n] *= FC.decay));
    wsum = wsum * FC.decay + 1;
    new Set([...Object.keys(p0), ...Object.keys(act)]).forEach((n) => (res[n] = (res[n] || 0) + (act[n] || 0) - (p0[n] || 0)));
  }
  return { history, weeks, graphs, strengths: L.strengths(), habit: habitNow() };
}

// target の週の予想。target より前のグラフだけを使う。使えるグラフがなければ null
// → { rows: [{ name, predicted, last, change（先週の増減） }], lastWeekKey, gapWeeks, weeksUsed, confidence, history, strengths, habit: [{ name, pt }], avg, lastAvg, keyOf }
export function forecastGraph(matches, externalMeta, target, opts = {}) {
  const graphs = opts.graphs || buildGraphs(externalMeta, opts.profiles);
  const past = graphs.weeks.filter((w) => w.weekKey < target);
  const lastW = past[past.length - 1];
  if (!lastW) return null;
  const gapWeeks = weeksBetween(lastW.weekKey, target);
  if (gapWeeks > FC.staleWeeks) return null;
  const R = replayForecast(matches, externalMeta, { ...opts, graphs, before: target });
  const before = past.length >= 2 ? past[past.length - 2].share : null;
  const p = withHabit(basePred(lastW.share, before, ownShares(matches, target, graphs.keyOf), R.strengths), R.habit, R.strengths.habit);
  const rows = Object.keys(p)
    .map((k) => ({
      name: graphs.nameOf(k),
      predicted: p[k],
      last: lastW.share[k] || 0,
      change: before ? (lastW.share[k] || 0) - (before[k] || 0) : 0,
    }))
    .filter((r) => r.predicted > 0)
    .sort((a, b) => b.predicted - a.predicted);
  // 平均は、増減を見られるようになった3週目から
  const scored = R.history.slice(1).slice(-12);
  const mean = (f) => (scored.length ? scored.reduce((a, h) => a + f(h), 0) / scored.length : null);
  const confidence = scored.length < 2 || gapWeeks >= 4 ? "低" : scored.length >= 6 && gapWeeks <= 2 ? "高" : "中";
  return {
    rows,
    lastWeekKey: lastW.weekKey,
    gapWeeks,
    weeksUsed: past.length,
    confidence,
    history: R.history.map((h) => ({ ...h, misses: missesOf(h, graphs.nameOf) })),
    strengths: R.strengths,
    habit: Object.entries(R.habit)
      .map(([k, v]) => ({ name: graphs.nameOf(k), pt: v * R.strengths.habit }))
      .filter((x) => Math.abs(x.pt) >= 0.1)
      .sort((a, b) => Math.abs(b.pt) - Math.abs(a.pt)),
    avg: mean((h) => h.overlap),
    lastAvg: mean((h) => h.lastOverlap),
    avgWeeks: scored.length,
    keyOf: graphs.keyOf,
  };
}

// 大きく外れたデッキ（予想 → 実際）
function missesOf(h, nameOf) {
  return Array.from(new Set([...Object.keys(h.pred), ...Object.keys(h.actual)]))
    .map((k) => ({ name: nameOf(k), predicted: h.pred[k] || 0, actual: h.actual[k] || 0 }))
    .sort((a, b) => Math.abs(b.actual - b.predicted) - Math.abs(a.actual - a.predicted))
    .slice(0, 3);
}

// 保存しておいた予想（前の作り方のものも同じ形）を、その週のグラフと照合する → { weekKey: 的中度 }
export function scoreSnapshots(snapshots, history, keyOf) {
  const out = {};
  (snapshots || []).forEach((sn) => {
    const h = history.find((x) => x.weekKey === (sn && sn.weekKey));
    if (!h || !Array.isArray(sn.rows)) return;
    const p = {};
    sn.rows.forEach((r) => (p[keyOf(r.name)] = (p[keyOf(r.name)] || 0) + (+r.predicted || 0)));
    out[sn.weekKey] = overlap(p, h.actual);
  });
  return out;
}

// 差から何を直しているかを、短い言葉で
export function explainForecast(f) {
  const s = f.strengths;
  const pct = (v) => `${Math.round(v * 100)}%`;
  const out = [];
  if (s.fade >= 0.05) out.push(`先週はじめて出た${FC.small}%未満のデッキは続かないことが多いので、${pct(s.fade)}小さく見ています`);
  if (s.revert >= 0.03) out.push(`先週の増減は続きにくいので、${pct(s.revert)}だけ戻しています`);
  else if (s.revert <= -0.03) out.push(`先週の増減が続きやすいので、${pct(-s.revert)}だけ延ばしています`);
  if (s.own > 0) out.push(`自分の記録を${pct(s.own)}混ぜています`);
  if (f.habit.length) out.push(`外れやすいデッキの補正：${f.habit.slice(0, 4).map((x) => `${x.name} ${x.pt > 0 ? "+" : "−"}${Math.abs(x.pt).toFixed(1)}pt`).join("、")}`);
  const off = [];
  if (!(s.own > 0)) off.push("自分の記録");
  if (!(s.habit > 0)) off.push("デッキごとの補正");
  if (off.length) out.push(`${off.join("と")}は、過去の週で当たりが良くならないので今は使っていません（毎週確かめ、良くなったら使います）`);
  return out;
}
