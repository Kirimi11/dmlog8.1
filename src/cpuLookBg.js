// CPUの先読みの画面側（担当 cpurl）：Web Worker（src/cpuLookWorker.js）に盤面と候補を送り、いちばん勝てた候補の番号を受け取る。
// カードは同じ Worker に1回だけ送る。Worker が使えない・時間内に答えがないときは null（ふつうの判断のまま）。
// 先読みの強さ（src/cpuLook.js と同じ目安。こちらに書くのは、画面のプログラムに練習の対戦を入れないため）
export const LOOK_N = 16; // 候補ごとに打ってみる回数（上限。2026-12-20 に 8→16：400戦で勝率が約3%上がった。時間の上限 LOOK_MS で止まる）
export const LOOK_MS = 450; // 1つの判断にかける時間の目安（ミリ秒）
export const LOOK_K = 4; // 比べる候補の数
let W = null;
let seq = 0;
export const resetLook = () => { if (wait.size) kill(); seq = 0; }; // 画面なしの対戦で、前の対戦の回数が次の対戦の乱数に残らないように（同じ配りなら同じ対戦になる）。係は使い回す（毎回作り直すと、画面なしでは前の係が残り、1試合で約25MBずつ増えた）
const sent = new Set();
const wait = new Map();
// Worker を止める（時間切れ・エラー：計算を続けていると次の質問が後ろに並ぶので、作り直す。カードも送り直す）
const kill = () => {
  wait.forEach((f) => f(null));
  wait.clear();
  sent.clear();
  try {
    if (W) W.terminate();
  } catch {
    // ignore
  }
  W = null;
};
const start = () => {
  if (W || typeof Worker !== "function") return W;
  try {
    W = new Worker(new URL("./cpuLookWorker.js", import.meta.url), { type: "module" });
    W.onmessage = (e) => {
      const m = e.data || {};
      const f = wait.get(m.id);
      if (!f) return;
      wait.delete(m.id);
      f(m.err ? null : m);
    };
    W.onerror = kill;
  } catch {
    W = null;
  }
  return W;
};
// q：{ kind, view, opts, a, model, cards: { 名前: カード }, n, ms }。返り値：Promise<{ best, rate, n } | null>
// CPUが考えている間は、裏の自己対戦がすぐ場所をゆずる（cpuSelfGentle.js。CPUの画面は iframe なので、いちばん上の画面に知らせる）
const think = (d) => {
  try {
    const t = window.top;
    t.__dmlogThink = Math.max(0, (t.__dmlogThink || 0) + d);
    t.__dmlogThinkAt = Date.now();
    if (d > 0 && t.__dmlogSelfHoldNow) t.__dmlogSelfHoldNow();
  } catch {
    // 知らせられなくても、考えるのは続ける
  }
};
export function askLook(q, timeout = 4000) {
  think(1);
  return ask(q, timeout).finally(() => think(-1));
}
function ask(q, timeout) {
  const w = start();
  if (!w) return Promise.resolve(null);
  const id = ++seq;
  const cards = {};
  Object.entries(q.cards || {}).forEach(([n, c]) => {
    if (c && !sent.has(n)) (cards[n] = c), sent.add(n);
  });
  return new Promise((ok) => {
    const t = setTimeout(() => {
      if (wait.has(id)) wait.delete(id), ok(null), kill();
    }, timeout);
    wait.set(id, (m) => (clearTimeout(t), ok(m)));
    try {
      w.postMessage({ ...q, id, cards, seed: (Date.now() ^ (id * 2654435761)) >>> 0 });
    } catch {
      wait.delete(id);
      clearTimeout(t);
      ok(null);
    }
  });
}
