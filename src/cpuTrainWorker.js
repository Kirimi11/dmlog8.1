// CPUのAIの「学習する」を、画面とは別の Web Worker で動かす（担当 cpurl。ほかの画面にいても続く）。
// 画面側（src/cpuLearnBg.js）とメッセージでやりとりする：
//   受ける：start { model, decks, cards, cap, rest } / pause / resume / stop / model { model }（あなたとの対戦で学んだモデルに入れかえ）
//   送る：progress { model, n, w } / done { model, n, w, why }
import "./workerShim.js";
import { makeLearner, prepDecks } from "./cpuTrain.js";

let L = null;
let paused = false;
let stop = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
self.onmessage = async (e) => {
  const m = e.data || {};
  if (m.type === "pause") paused = true;
  else if (m.type === "resume") paused = false;
  else if (m.type === "stop") stop = true;
  else if (m.type === "model" && L && m.model) L.reset(m.model);
  else if (m.type === "start") {
    stop = false;
    paused = false;
    const map = new Map(Object.entries(m.cards || {}));
    const lookup = (n) => map.get(n) || null;
    const decks = prepDecks(m.decks || [], lookup);
    if (!decks.length) return self.postMessage({ type: "done", n: 0, w: 0, why: "nodeck" });
    L = makeLearner(m.model, decks, { lookup, cardCache: new Map(), seed: Date.now() });
    let n = 0;
    let w = 0;
    const cap = m.cap || 2000;
    while (!stop && n < cap) {
      if (paused) {
        await sleep(1000);
        continue;
      }
      const r = L.step();
      n++;
      w += r.R;
      if (n % 10 === 0) self.postMessage({ type: "progress", model: L.model, n, w: Math.round((w / n) * 100) });
      await sleep(m.rest || 100);
    }
    self.postMessage({ type: "done", model: L.model, n, w: n ? Math.round((w / n) * 100) : 0, why: stop ? "stop" : "cap" });
    L = null;
  }
};
