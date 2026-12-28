// 裏の自己対戦（cpuSelfBg.js）を、本人の操作と対戦のじゃまにならないように、いつ止めるか（12-28）
// ・対戦中（人・CPU）と一人回し：CPUが考えている間と、画面を触っている間（触り終わって4秒まで）は止まる。それ以外も1秒ごとに半分だけ進める（熱と電池）
// ・ほかの画面：触っている間（1秒）だけ止まる。自己対戦の画面を開いている間は止まらない
// ・重い端末：対戦中に、進めている1秒と止まっている1秒で画面の遅れをくらべ、はっきり遅れるなら、その後の対戦中は休む。対戦中に急に閉じた時（メモリ不足など）も、7日の間は対戦中に休む
import { selfHeld, HOLD, inMatch } from "./cpuQuiet.js";
import { wantOk } from "./cpuSelfMark.js";
export const LIVE_KEY = "dmlog_cpu_selflive", HEAVY_KEY = "dmlog_cpu_selfheavy";
const TAIL = 1500, WEEK = 7 * 24 * 3600e3, LATE = 34; // TAIL：CPUの考えが終わってから進めるまで。LATE：これより長くあいた分を「遅れ」に数える（ミリ秒）
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* なくてもよい */ } };
export const thinking = (w = window, t = Date.now()) => { const d = t - (w.__dmlogThinkAt || 0); return (w.__dmlogThink || 0) > 0 ? d < 20000 : d < TAIL; }; // 途中で閉じた対戦の数え残しは20秒で忘れる
let slow = false; // このアプリを開いている間だけの「重い」
export const heavy = (t = Date.now()) => slow || t - (+get(HEAVY_KEY) || 0) < WEEK;
// 今、係を止めるか。half：対戦中の1秒ごとの休み
export function gentleHold(t = Date.now(), match = inMatch(), w = window) {
  if (match) return heavy(t) ? "heavy" : thinking(w, t) ? "think" : selfHeld(t) ? "touch" : Math.floor(t / 1000) % 2 ? "half" : "";
  return !w.__dmlogSelfOpen && (w.__dmlogSelfHold || 0) - HOLD + 1000 > t ? "touch" : "";
}
// 画面の遅れをくらべる。x：{ on:[時間, 遅れ], off:[時間, 遅れ] }（ミリ秒）
export const tooSlow = ({ on, off }) => on[0] > 20000 && off[0] > 20000 && on[1] / on[0] > 0.03 && on[1] / on[0] > 2 * (off[1] / off[0]);
// 自己対戦が動いている間だけ見はる。返り値：やめる関数
export function watchGentle() {
  if (get(LIVE_KEY)) put(LIVE_KEY, null), put(HEAVY_KEY, String(Date.now())); // 前は、対戦中に急に閉じた
  const m = { on: [0, 0], off: [0, 0] };
  let raf = 0, last = 0, live = false;
  const mark = (on) => { if (on !== live) (live = on), put(LIVE_KEY, on ? "1" : null); };
  const frame = (t) => {
    raf = 0;
    const h = gentleHold(), g = t - last;
    if (last && g < 1000 && (h === "" || h === "half")) { const x = h ? m.off : m.on; x[0] += g; x[1] += Math.max(0, g - LATE); }
    last = t;
    next();
  };
  const next = () => { if (!raf && inMatch() && !document.hidden && !heavy() && typeof requestAnimationFrame === "function") raf = requestAnimationFrame(frame); };
  const t = setInterval(() => {
    mark(inMatch() && !document.hidden && !heavy());
    if (!raf) last = 0, next();
    if (!slow && tooSlow(m)) slow = true;
  }, 1000);
  const bye = () => (mark(false), wantOk()); // ふつうに閉じた・隠れた：落ちたのではない
  const vis = () => document.hidden && bye();
  window.addEventListener("pagehide", bye);
  document.addEventListener("visibilitychange", vis);
  return () => { clearInterval(t); if (raf) cancelAnimationFrame(raf); mark(false); window.removeEventListener("pagehide", bye); document.removeEventListener("visibilitychange", vis); };
}
