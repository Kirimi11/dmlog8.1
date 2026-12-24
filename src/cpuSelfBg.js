// 自己対戦で鍛えるCPU（担当 cpurl→cpureal。持ち主だけ。2026-12-22〜）の画面側。12-24 から本物のカード処理で戦わせる（前は cpuSim.js の簡単な対戦で、
// そこで勝ち越した考え方が本物の対戦では差にならなかった）。勝ち越した考え方は「改善の提案」に結果をつけて見せる。自動では入れない。
import { deviceDecks } from "./cpuLearnBg.js";
import { VALUE_KEY, cleanValue } from "./cpuValue.js";
import { cpuFlags } from "./cpuFlags.js";
import { runSelf } from "./cpuSelfReal.js";
import { selfHeld, watchTouch } from "./cpuQuiet.js";
import { selfNowSet, selfNowReset } from "./selfNow.js"; // 「自己対戦中」の表示

export const SELF_EV = "dmlog-cpu-self";
const st = { run: false, stop: false, why: "", ac: null };
export const selfState = () => ({ run: st.run, why: st.why });
const emit = () => {
  try {
    window.dispatchEvent(new Event(SELF_EV));
  } catch {
    // ignore
  }
};
export function savedValue() {
  try {
    const j = JSON.parse(localStorage.getItem(VALUE_KEY) || "null");
    return j && cleanValue(j.m) ? { ...j, m: cleanValue(j.m) } : null;
  } catch {
    return null;
  }
}
// この端末のCPUが使う形勢の判断（勝ち越した時だけ）
export function activeValue() {
  const s = savedValue();
  return s && s.on ? s.m : null;
}
export function setValueOn(on) {
  const s = savedValue();
  if (!s) return false;
  localStorage.setItem(VALUE_KEY, JSON.stringify({ ...s, on: !!on }));
  emit();
  return !!on;
}
// 自己対戦：本物のカード処理（対戦の画面と同じ。build/buildReal.js の realGame）で、今のCPUと、改善の提案をまだ入れていない考え方のCPUを戦わせる。
// 進み方・勝ち越しの決め方は cpuSelfReal.js。画面が隠れている間・デッキや対戦の画面を開いている間は休む
const busyWhy = () => (document.hidden ? "hidden" : window.__dmlogScreen === "deck" || window.__dmlogCsBusy || window.__dmlogRealBusy ? "match" : "");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function startSelf() {
  if (st.run) return "";
  const decks = deviceDecks().map((d) => ({ name: d.name, cards: d.cards.map(([n, q]) => ({ n, q })) })).filter((d) => d.cards.reduce((a, c) => a + (+c.q || 0), 0) >= 40);
  if (!decks.length) return selfNowReset({ why: "nodeck" }), "nodeck";
  selfNowReset({ on: true, phase: "準備しています" });
  Object.assign(st, { run: true, stop: false, why: "" });
  emit();
  let why = "error";
  const unwatch = watchTouch(); // 触っている間は休む
  try {
    const { realGame } = await import("./build/buildReal.js");
    const play = async (a, b, o) => {
      for (;;) {
        while (busyWhy() && !st.stop) {
          selfNowSet({ why: busyWhy() });
          await wait(3000);
        }
        if (st.stop) return null;
        const ac = new AbortController();
        st.ac = ac;
        window.__dmlogSelfBusy = 1;
        let k = 0;
        const t = setInterval(() => (busyWhy() ? ac.abort() : ++k % 4 === 0 && selfNowSet({})), 1000); // 進んでいる印。対戦を始めた・画面を隠した時はその試合をやめる
        try {
          const r = await realGame(a, b, { ...o, signal: ac.signal, quiet: true, held: selfHeld, timeout: 20 * 60 * 1000 });
          if (!ac.signal.aborted) return r;
        } catch {
          if (!ac.signal.aborted) return { win: null, why: "エラー" };
        } finally {
          clearInterval(t);
          window.__dmlogSelfBusy = 0;
          st.ac = null;
        }
      }
    };
    why = await runSelf({
      decks,
      play,
      flags: cpuFlags,
      stop: () => st.stop,
      say: (x) => (selfNowSet({ ...x, ...(st.stop ? { why: "stopping" } : {}) }), emit()),
      onEnd: () => emit(),
    });
  } catch {
    why = "error";
  }
  unwatch();
  Object.assign(st, { run: false, why });
  selfNowSet({ on: false, why });
  emit();
  return "";
}
export function stopSelf() {
  st.stop = true;
  st.why = "stopping";
  selfNowSet({ why: "stopping" });
  if (st.ac) st.ac.abort();
  emit();
}
// 提案を入れる：その重みをこの端末のCPUで使う
export function adoptValue(data) {
  if (!data || !cleanValue(data.m)) return false;
  localStorage.setItem(VALUE_KEY, JSON.stringify({ m: data.m, on: true, win: data.win, n: data.n, at: Date.now() }));
  emit();
  return true;
}
