// CPUのAIの「学習する」の本体（画面側）。Web Worker（src/cpuTrainWorker.js）で練習の対戦を回し、
// ほかの画面に移っても続ける（アプリを閉じる・ページを読み直すまで）。担当 cpurl。
// ・画面が見えていないあいだ（ほかのアプリ・画面を消した）は休む（visibilitychange）
// ・1戦ごとに少し休む（rest）。1回の「学習する」で SESSION_CAP 戦まで（それで止まる）
// ・10戦ごとにモデルを端末に保存。あなたとの対戦で学んだモデル（CPUの画面が保存）が来たら、Worker のモデルを入れかえる
// ・Worker が使えない端末では、この画面のあいだだけ同じ学習を少しずつ動かす
import { loadCards, loadCardText, findCard } from "./cards.jsx";
import { loadRL, saveRL, ensureRL, RL_KEY } from "./cpuRL.js";

export const SESSION_CAP = 2000;
export const BG_EV = "dmlog-cpu-rl-bg";
const st = { run: false, n: 0, w: 0, cap: SESSION_CAP, why: "", worker: null, fallbackStop: null };
export const bgState = () => ({ run: st.run, n: st.n, w: st.w, cap: st.cap, why: st.why });
const emit = () => {
  try {
    window.dispatchEvent(new Event(BG_EV));
  } catch {
    // ignore
  }
};

// 練習に使うデッキ：デッキの一覧と、CPU用に直したデッキ
export function deviceDecks() {
  const out = [];
  try {
    (JSON.parse(localStorage.getItem("deck_lists") || "[]") || []).forEach((d) => d && Array.isArray(d.cards) && d.cards.length && out.push({ name: d.name, cards: d.cards.map((x) => [x.n, x.q]) }));
  } catch {
    // ignore
  }
  try {
    const c = JSON.parse(localStorage.getItem("dmlog_cpu_deck") || "null");
    if (c && Array.isArray(c.cards) && c.cards.length) out.push({ name: c.name || "CPU", cards: c.cards.map((x) => [x.n, x.q]) });
  } catch {
    // ignore
  }
  return out.slice(0, 30);
}

let hooked = false;
function hook() {
  if (hooked) return;
  hooked = true;
  document.addEventListener("visibilitychange", () => st.worker && st.worker.postMessage({ type: document.hidden ? "pause" : "resume" }));
  // CPUの画面（同じ端末の別の画面）があなたとの対戦で学んで保存した：Worker のモデルを入れかえる
  window.addEventListener("storage", (e) => {
    if (e.key !== RL_KEY || !st.worker || !e.newValue) return;
    try {
      st.worker.postMessage({ type: "model", model: JSON.parse(e.newValue) });
    } catch {
      // ignore
    }
  });
}

const finish = (why) => {
  st.run = false;
  st.why = why;
  st.worker = null;
  emit();
};

// 始める。返り値：始められなかった理由（""＝始めた）
export async function startBg() {
  if (st.run) return "";
  const decks = deviceDecks();
  if (!decks.length) return "nodeck";
  st.run = true;
  st.n = 0;
  st.w = 0;
  st.why = "";
  emit();
  try {
    const db = await loadCards();
    await loadCardText();
    const cards = {};
    decks.forEach((d) => d.cards.forEach(([n]) => {
      const c = findCard(db, n);
      if (c) cards[n] = c;
    }));
    const model = (await ensureRL()) || loadRL();
    hook();
    if (typeof Worker === "function") {
      try {
        const w = new Worker(new URL("./cpuTrainWorker.js", import.meta.url), { type: "module" });
        st.worker = w;
        w.onmessage = (e) => {
          const m = e.data || {};
          if (st.worker !== w) return; // killBg の後に届いた物
          if (m.model) saveRL(m.model);
          st.n = m.n || st.n;
          st.w = m.w != null ? m.w : st.w;
          if (m.type === "done") {
            w.terminate();
            finish(m.why || "stop");
          } else emit();
        };
        w.onerror = () => {
          w.terminate();
          finish("error");
        };
        w.postMessage({ type: "start", model, decks, cards, cap: SESSION_CAP, rest: 100 });
        if (document.hidden) w.postMessage({ type: "pause" });
        return "";
      } catch {
        st.worker = null;
      }
    }
    // Worker が使えない：この画面で少しずつ（画面が見えないあいだは休む）
    const [{ makeLearner, prepDecks }] = await Promise.all([import("./cpuTrain.js")]);
    const lookup = (n) => cards[n] || null;
    const L = makeLearner(model, prepDecks(decks, lookup), { lookup, cardCache: new Map() });
    let stop = false;
    st.fallbackStop = () => (stop = true);
    let w = 0;
    while (!stop && st.n < SESSION_CAP) {
      if (document.hidden) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      const r = L.step();
      st.n++;
      w += r.R;
      st.w = Math.round((w / st.n) * 100);
      if (st.n % 10 === 0) (saveRL(L.model), emit());
      await new Promise((r) => setTimeout(r, 120));
    }
    saveRL(L.model);
    finish(stop ? "stop" : "cap");
    return "";
  } catch (e) {
    console.error("cpu rl bg", e);
    finish("error");
    return "error";
  }
}
export function stopBg() {
  if (st.worker) st.worker.postMessage({ type: "stop" });
  if (st.fallbackStop) st.fallbackStop();
}
// すぐに止める（学習をリセット・復元の前）。stopBg は「止めて」と頼むだけで、最後のモデルが後から届いて書かれる
export function killBg() {
  if (st.worker) {
    st.worker.terminate();
    finish("stop");
  }
  if (st.fallbackStop) st.fallbackStop();
}
