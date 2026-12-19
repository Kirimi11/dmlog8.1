// Web Worker の中で、画面用のモジュール（window・localStorage を使うもの）を読めるようにする（担当 cpurl）。
// Worker の中の localStorage はメモリだけ（端末の保存には書かない。結果は画面側に送って保存する）
const g = typeof self !== "undefined" ? self : globalThis;
if (typeof g.window === "undefined") g.window = g;
if (typeof g.localStorage === "undefined") {
  const mem = {};
  g.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
}
if (typeof g.addEventListener !== "function") g.addEventListener = () => {};
if (typeof g.dispatchEvent !== "function") g.dispatchEvent = () => {};
