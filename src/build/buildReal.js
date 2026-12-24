// CPUと構築する：本物の対戦（SoloPlay.jsx の盤面・CPU本体）でデッキの強さを測る（2026-12-20 ユーザー指示「作り替える」）。
// 簡単な対戦（cpuSim）は強さを測れていなかった（でたらめな40枚が45%、入賞リストの創世竜ループが18%）ので、
// CPU対戦と同じしくみ（見えない CPU の画面 ?cpu=1 を2つ、端末の中の部屋 cpu-〜 で戦わせる。tools/bot-cpuvs.mjs と同じ）で試合する。
// CPU の画面は ?cpufast=1 で間（ま）を短くする。勝ち負けは CPU の画面が window.top.__dmlogCpuResults に書く（SoloPlay.jsx の vsFinish）。
// 測った結果は端末に残し（localStorage dmlog_build_bench。同期しない）、画面を開いている間に少しずつ続きから回す。

import { benchFresh } from "../cpuFlags.js"; // CPUの強化を入れたら相性を測り直す
const BENCH_KEY = "dmlog_build_bench";
const JOB_KEY = "dmlog_cpu_job";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const topWin = () => {
  try {
    const w = window.top || window;
    void w.document;
    return w;
  } catch {
    return window;
  }
};

// 1試合。a・b：{ name, cards }。→ { win: "a"|"b"|null, why, turn, ms }
export async function realGame(a, b, opt = {}) {
  const timeout = opt.timeout || 6 * 60 * 1000;
  const stall = opt.stall || 75 * 1000;
  const id = `rb${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const room = `cpu-${id}`;
  const w = topWin();
  const rooms = () => w.__dmlogCpuRooms;
  const res = () => (w.__dmlogCpuResults || {});
  if (!opt.quiet) w.__dmlogRealBusy = (w.__dmlogRealBusy || 0) + 1; // ほかの測る対戦の間は、自己対戦が場所をゆずる（cpuSelfBg.js）
  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:fixed;left:-5000px;top:0;width:800px;height:844px;opacity:0;pointer-events:none;overflow:hidden";
  document.body.appendChild(box);
  const oldJob = opt.quiet ? null : localStorage.getItem(JOB_KEY); // quiet（自己対戦）：端末の保存に何も書かない
  const add = (deck, pid, flags) => {
    if (opt.quiet) (w.__dmlogCpuJobs = w.__dmlogCpuJobs || {})[pid] = { pass: `cpu:${id}`, cards: deck.cards, deckName: `CPU：${deck.name || "デッキ"}`, flags: flags || {}, guides: [a, b], quiet: 1 };
    else localStorage.setItem(JOB_KEY, JSON.stringify({ pass: `cpu:${id}`, cards: deck.cards, deckName: `CPU：${deck.name || "デッキ"}` }));
    const f = document.createElement("iframe");
    f.title = "CPU";
    f.tabIndex = -1;
    f.src = `${(typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL) || "/"}?cpu=1&cpupid=${pid}&cpufast=1`;
    f.style.cssText = "width:390px;height:844px;border:0";
    box.appendChild(f);
  };
  const t0 = Date.now();
  let out = { win: null, why: "時間切れ", turn: 0, ms: 0 };
  // 2026-12-23：CPUと対戦の画面と同じく、TopTier の動画のまとめに合うデッキはその回し方（ループの手順も）を入れてから戦う。
  // 前は画面から選んだ時だけ入っていて、裏の試合（CSシミュレーター・環境デッキどうし・CPUと構築する）の創世竜ループはループの手順を知らずに殴っていた
  if (!opt.quiet) try {
    const g = await import("../cpuGuide.js");
    await Promise.all([g.learnGuide(a, { builtinOnly: true }), g.learnGuide(b, { builtinOnly: true })]);
  } catch {
    /* 入れられなくても試合はする */
  }
  try {
    add(a, `${id}a`, opt.flagsA);
    for (let i = 0; i < 240; i++) {
      await sleep(250);
      if (opt.signal && opt.signal.aborted) throw new Error("止めました");
      const r = rooms() && rooms().get(room);
      if (r && r.seats.p1) break;
    }
    add(b, `${id}b`, opt.flagsB);
    let last = -1;
    let lastAt = Date.now();
    while (Date.now() - t0 < timeout) {
      await sleep(500);
      if (opt.signal && opt.signal.aborted) throw new Error("止めました");
      const ra = res()[`${room}|${id}a`];
      const rb = res()[`${room}|${id}b`];
      if (ra || rb) {
        const aWin = ra ? ra.win : !rb.win;
        out = { win: aWin ? "a" : "b", why: (ra || rb).reason, turn: (ra || rb).turn || 0 };
        break;
      }
      if (opt.held && opt.held()) lastAt = Date.now(); // 画面を触っている間は休んでいるので、止まりと数えない
      const r = rooms() && rooms().get(room);
      let ka = 0; // 担当 sousei：CPUが創世竜ループを回している間は、やりとりがなくても進んでいる（SoloPlay の __dmlogCpuLoopKit.act）
      try { ka = (window.__dmlogCpuLoopKit || {}).act || 0; } catch { ka = 0; }
      const n = (r ? r.log.length : 0) + ka;
      if (n !== last) {
        if (opt.onMove) opt.onMove(n);
        last = n;
        lastAt = Date.now();
      } else if (Date.now() - lastAt > stall) {
        out = { win: null, why: "止まり", turn: 0 };
        break;
      }
    }
  } finally {
    if (!opt.quiet) w.__dmlogRealBusy = Math.max(0, (w.__dmlogRealBusy || 1) - 1);
    box.remove();
    try {
      if (opt.quiet) { delete w.__dmlogCpuJobs[`${id}a`]; delete w.__dmlogCpuJobs[`${id}b`]; }
      else if (oldJob == null) localStorage.removeItem(JOB_KEY);
      else localStorage.setItem(JOB_KEY, oldJob);
      if (rooms()) rooms().delete(room);
      const R = w.__dmlogCpuResults;
      if (R) Object.keys(R).forEach((k) => k.startsWith(room + "|") && delete R[k]);
    } catch {
      /* ignore */
    }
  }
  out.ms = Date.now() - t0;
  return out;
}

// ---- 測った結果（端末に残す） ----
export const deckSig = (cards) =>
  [...(cards || [])]
    .map((c) => `${c.n}×${+c.q || 0}`)
    .sort()
    .join("|");
export function loadBench() {
  try {
    benchFresh(BENCH_KEY);
    const j = JSON.parse(localStorage.getItem(BENCH_KEY) || "{}");
    return j && typeof j === "object" ? j : {};
  } catch {
    return {};
  }
}
export function saveBench(b) {
  try {
    // 古いものから消して 300 組まで
    const keys = Object.keys(b).sort((x, y) => (b[x].at || 0) - (b[y].at || 0));
    while (keys.length > 300) delete b[keys.shift()];
    localStorage.setItem(BENCH_KEY, JSON.stringify(b));
  } catch {
    /* 容量いっぱい */
  }
  return b;
}
// デッキ sig × 相手 key の成績 { w, l, n(止まり), at }
export const pairKey = (sig, oppKey) => `${oppKey}::${sig}`;
export function recOf(bench, cards, oppKey) {
  return bench[pairKey(deckSig(cards), oppKey)] || { w: 0, l: 0, n: 0 };
}
export function addRec(bench, cards, oppKey, r) {
  const k = pairKey(deckSig(cards), oppKey);
  const o = bench[k] || { w: 0, l: 0, n: 0 };
  if (r.win === "a") o.w++;
  else if (r.win === "b") o.l++;
  else o.n++;
  o.at = Date.now();
  bench[k] = o;
  return bench;
}

// 比べる相手：環境の重みの大きい順に k 個
export function benchOpps(env, k = 3) {
  return ((env && env.decks) || [])
    .filter((d) => !d.dropped && d.weight > 0 && d.cards && d.cards.length)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, k);
}
// 重みつき勝率と試合数（相手ごとの勝率を、相手の重みでならす）
export function benchWr(bench, cards, opps) {
  let sw = 0;
  let s = 0;
  let games = 0;
  let w = 0;
  opps.forEach((o) => {
    const r = recOf(bench, cards, o.key);
    const g = r.w + r.l;
    games += g;
    w += r.w;
    if (!g) return;
    sw += o.weight;
    s += o.weight * (r.w / g);
  });
  return { wr: sw ? s / sw : null, games, w };
}
// 案が入賞リストより強いと言えるか：試合数が足りて、勝率の差が誤差（2つの割合の差の標準誤差×1.3）を超える
export const REAL = { minGames: 12, maxGames: 36, perStep: 1 };
export function realVerdict(bench, cand, ref, opps) {
  const a = benchWr(bench, cand, opps);
  const b = benchWr(bench, ref, opps);
  if (a.games < REAL.minGames || b.games < REAL.minGames) return { state: "measuring", a, b };
  const pa = a.w / a.games;
  const pb = b.w / b.games;
  const se = Math.sqrt((pa * (1 - pa)) / a.games + (pb * (1 - pb)) / b.games) || 0.1;
  const d = a.wr - b.wr;
  if (d > 1.3 * se && d >= 0.08) return { state: "stronger", d, a, b };
  if (a.games >= REAL.maxGames || d < -se) return { state: "notStronger", d, a, b };
  return { state: "measuring", d, a, b };
}
// 次に回す1試合（いちばん試合の少ない組から）。list：[{ id, cards, name }]（入賞リストを含む）
export function nextJob(bench, list, opps) {
  let best = null;
  list.forEach((d) => {
    opps.forEach((o) => {
      const r = recOf(bench, d.cards, o.key);
      const g = r.w + r.l + r.n;
      if (r.n >= 3) return; // 3回止まった組は回さない
      if (!best || g < best.g) best = { d, o, g };
    });
  });
  return best && best.g < REAL.maxGames / Math.max(1, opps.length) ? best : null;
}
