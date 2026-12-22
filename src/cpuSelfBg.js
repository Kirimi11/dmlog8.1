// 自己対戦で鍛えるCPU（担当 cpurl。持ち主だけ。2026-12-22〜）の画面側：Web Worker（cpuSelfWorker.js）を動かし、進み具合を覚える。
// 鍛えた形勢の判断は、今のCPUに同じ配りで勝ち越した時だけ（USE_MIN 局以上・勝率 USE_WIN 以上）この端末のCPUの先読みで使う（VALUE_KEY の on）。
import { loadCards, loadCardText, findCard } from "./cards.jsx";
import { deviceDecks } from "./cpuLearnBg.js";
import { loadRL } from "./cpuRL.js";
import { VALUE_KEY, cleanValue } from "./cpuValue.js";

export const USE_MIN = 200;
export const USE_WIN = 0.53;
export const SELF_EV = "dmlog-cpu-self";
const st = { run: false, round: 0, pos: 0, acc: 0, win: 0, n: 0, why: "", w: null };
export const selfState = () => ({ ...st, w: undefined });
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
export async function startSelf() {
  if (st.run) return "";
  const decks = deviceDecks();
  if (!decks.length) return "nodeck";
  Object.assign(st, { run: true, round: 0, pos: 0, acc: 0, win: 0, n: 0, why: "" });
  emit();
  try {
    const db = await loadCards();
    await loadCardText();
    const cards = {};
    decks.forEach((d) => d.cards.forEach(([n]) => {
      const c = findCard(db, n);
      if (c) cards[n] = c;
    }));
    const w = new Worker(new URL("./cpuSelfWorker.js", import.meta.url), { type: "module" });
    st.w = w;
    // はじめは、ここで2万局の自己対戦から鍛えて置いた重み（public/cpu-value.json）から続ける
    let prev = savedValue();
    if (!prev) {
      try {
        const r = await fetch("/cpu-value.json", { cache: "no-cache" });
        const m = r.ok ? cleanValue(await r.json()) : null;
        if (m) prev = { m };
      } catch {
        prev = null;
      }
    }
    w.onmessage = (e) => {
      const m = e.data || {};
      if (m.type === "progress") {
        Object.assign(st, { round: m.round, pos: m.pos, acc: m.acc, win: m.win, n: m.n });
        // 鍛えた重みは毎周のこす。今のCPUに勝ち越したら、この端末のCPUで使う（負けている間は使わない）
        const on = m.n >= USE_MIN && m.win >= USE_WIN;
        try {
          localStorage.setItem(VALUE_KEY, JSON.stringify({ m: m.value, on, win: m.win, n: m.n, at: Date.now() }));
        } catch {
          // ignore
        }
      } else if (m.type === "done") {
        st.run = false;
        st.why = m.why || "";
        w.terminate();
        st.w = null;
      }
      emit();
    };
    w.onerror = () => {
      st.run = false;
      st.why = "error";
      emit();
    };
    w.postMessage({ type: "start", decks, cards, model: loadRL(), value: prev && prev.m, games: 150, evalGames: 10 });
  } catch {
    st.run = false;
    st.why = "error";
    emit();
  }
  return "";
}
export function stopSelf() {
  if (st.w) st.w.postMessage({ type: "stop" });
  st.why = "stopping";
  emit();
}
