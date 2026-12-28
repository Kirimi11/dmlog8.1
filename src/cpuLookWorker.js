// CPUの先読み（src/cpuLook.js）を、画面とは別の Web Worker で動かす（担当 cpurl。考えているあいだも画面が固まらないように）。
// 受ける：{ id, kind, view, opts, a, model, cards（まだ送っていないカードだけ）, n, ms, seed } → 送る：{ id, best, rate, n } か { id, err }
import "./workerShim.js";
import { lookDecide } from "./cpuLook.js";

const cards = {};
self.onmessage = (e) => {
  const q = e.data || {};
  Object.assign(cards, q.cards || {});
  try {
    const r = lookDecide({ ...q, cards });
    self.postMessage({ id: q.id, best: r.best, rate: r.rate, n: r.n, ...(r.prog ? { prog: r.prog } : {}), ...(r.read ? { read: r.read } : {}), ...(r.time ? { time: r.time } : {}) });
  } catch (err) {
    self.postMessage({ id: q.id, err: String((err && err.message) || err) });
  }
};
