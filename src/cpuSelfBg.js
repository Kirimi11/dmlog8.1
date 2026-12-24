// 自己対戦で鍛えるCPU（担当 cpurl。持ち主だけ。2026-12-22〜）の画面側：Web Worker（cpuSelfWorker.js）を動かし、進み具合を覚える。
// 鍛えた形勢の判断は、今のCPUに同じ配りで勝ち越した時（USE_MIN 局以上・勝率 USE_WIN 以上）に「改善の提案」（cpuPropose.js）として出し、
// あなたが「入れる」を押した時だけ、この端末のCPUの先読みで使う（VALUE_KEY の on。2026-12-22 ユーザー指示で自動では入れない）。
import { loadCards, loadCardText, findCard } from "./cards.jsx";
import { deviceDecks } from "./cpuLearnBg.js";
import { loadRL } from "./cpuRL.js";
import { VALUE_KEY, cleanValue } from "./cpuValue.js";
import { propose } from "./cpuPropose.js";
import { selfNowSet, selfNowReset } from "./selfNow.js"; // 「自己対戦中」の表示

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
  if (!decks.length) return selfNowReset({ why: "nodeck" }), "nodeck";
  selfNowReset({ on: true, phase: "準備しています" });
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
    const runId = Date.now().toString(36); // 学習を始めるたびに別の提案（前に「入れない」にした重みとは別物）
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
      if (m.type === "game") {
        const { type, ...x } = m;
        void type;
        selfNowSet({ ...x, ended: !!x.last, ...(st.why === "stopping" ? { why: "stopping" } : {}) });
        return;
      }
      if (m.type === "progress") {
        Object.assign(st, { round: m.round, pos: m.pos, acc: m.acc, win: m.win, n: m.n });
        // 鍛えた重みは毎周のこす（使うかどうかは今のまま。入れたものを勝手に入れかえない）。勝ち越したら提案する
        const cur = savedValue();
        try {
          if (!(cur && cur.on)) localStorage.setItem(VALUE_KEY, JSON.stringify({ m: m.value, on: false, win: m.win, n: m.n, at: Date.now() }));
        } catch {
          // ignore
        }
        if (m.n >= USE_MIN && m.win >= USE_WIN)
          propose({
            key: "value:" + runId,
            kind: "value",
            title: "自己対戦で鍛えた形勢の判断を、CPUの先読みで使う",
            why: "試しに打つ対戦を2ターン先で止めてこの判断で点をつけると、同じ時間でより多く読めるため",
            ev: `今のCPUと同じ配りで席を入れかえて${m.n}局：勝率${Math.round(m.win * 1000) / 10}%（${m.round}周・${m.pos.toLocaleString()}局面で学習、勝つ側を当てた割合${Math.round(m.acc * 1000) / 10}%）`,
            data: { m: m.value, win: m.win, n: m.n },
          });
      } else if (m.type === "done") {
        st.run = false;
        st.why = m.why || "";
        selfNowSet({ on: false, why: m.why || "stop" });
        w.terminate();
        st.w = null;
      }
      emit();
    };
    w.onerror = () => {
      selfNowSet({ on: false, why: "error" });
      st.run = false;
      st.why = "error";
      emit();
    };
    w.postMessage({ type: "start", decks, cards, model: loadRL(), value: prev && prev.m, games: 150, evalGames: 10 });
  } catch {
    selfNowSet({ on: false, why: "error" });
    st.run = false;
    st.why = "error";
    emit();
  }
  return "";
}
export function stopSelf() {
  if (st.w) st.w.postMessage({ type: "stop" });
  st.why = "stopping";
  selfNowSet({ why: "stopping" });
  emit();
}
// 提案を入れる：その重みをこの端末のCPUで使う
export function adoptValue(data) {
  if (!data || !cleanValue(data.m)) return false;
  localStorage.setItem(VALUE_KEY, JSON.stringify({ m: data.m, on: true, win: data.win, n: data.n, at: Date.now() }));
  emit();
  return true;
}
