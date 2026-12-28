// 裏の試合（自己対戦。12-27 からは CSシミュレーター・CPUと構築する・環境デッキどうし も）のCPUの画面（見えない iframe）を、ほかの機能から切り離す（担当 cpureal。2026-12-24 ユーザー「そこを動かしても他の機能には影響ないようにして」）。
// この画面の中の localStorage への書きこみ（CPUの振り返り・学習・デッキの回し方・対戦のまとめ など）を、その画面のメモリだけに置く。読むのは今までどおり。
// 普通の対戦の画面では使わない（CpuHost.jsx が job.quiet の時だけ呼ぶ）
// pass：そのまま端末に残す名前（練習の対戦だけ）
export function quietStorage(w = window, pass = []) {
  if (w.__dmlogQuiet) return w.__dmlogQuiet;
  const ls = w.localStorage;
  const mem = new Map();
  // 本物のブラウザの localStorage は、じかに setItem を書きかえると「setItem」というデータになってしまうので、もとの型（この iframe の分だけ）を書きかえる
  const T = w.Storage && w.Storage.prototype && w.Storage.prototype.setItem ? w.Storage.prototype : ls;
  const { getItem, setItem, removeItem, clear } = T;
  const ours = (x) => T === ls || x === ls;
  const mine = (x, k) => ours(x) && !pass.includes(String(k));
  T.getItem = function (k) { return mine(this, k) && mem.has(String(k)) ? mem.get(String(k)) : getItem.call(this, k); };
  T.setItem = function (k, v) { return mine(this, k) ? void mem.set(String(k), String(v)) : setItem.call(this, k, v); };
  T.removeItem = function (k) { return mine(this, k) ? void mem.set(String(k), null) : removeItem.call(this, k); };
  T.clear = function () { if (!ours(this)) clear.call(this); };
  w.__dmlogQuiet = mem;
  return mem;
}
// 画面を触っている間は、自己対戦のCPUの考えを止めて場所をゆずる（触り終わって HOLD ミリ秒で続きから）
export const HOLD = 4000;
export const selfHeld = (now = Date.now()) => {
  try {
    return (window.top.__dmlogSelfHold || 0) > now;
  } catch {
    return false;
  }
};
export function watchTouch(w = window) {
  const f = () => { w.__dmlogSelfHold = Date.now() + HOLD; };
  const ev = ["pointerdown", "pointermove", "touchmove", "keydown", "wheel", "scroll"];
  ev.forEach((e) => w.addEventListener(e, f, { passive: true, capture: true }));
  return () => { ev.forEach((e) => w.removeEventListener(e, f, { capture: true })); w.__dmlogSelfHold = 0; };
}
// 対戦中・一人回しの間か（wake.js の useWake が数える）。裏の自己対戦が、この間は控えめに進む（cpuSelfGentle.js）
let games = 0;
export const matchUp = () => { games++; return () => void games--; };
export const inMatch = () => games > 0;
// 12-28（ユーザー「ループを進めてたら処理落ちした」）：1ターンの操作が多い時（ループ・長いコンボ）は、裏の自己対戦の係を閉じて、メモリと計算を対戦に返す（cpuSelfBg.js）
export const LONG = 40, LONG_MS = 60000;
let ops = { t: null, n: 0, at: 0 };
export const opMark = (turn, now = Date.now()) => { if (ops.t !== turn) ops = { t: turn, n: 0, at: ops.at }; if (++ops.n >= LONG) ops.at = now; };
export const longTurn = (now = Date.now()) => now - ops.at < LONG_MS;
