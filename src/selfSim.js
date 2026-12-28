// アプリの自己対戦の1試合を、画面なしの係（Web Worker。src/headless/selfWorker.js）で動かす（12-28）。使い方と返す物は build/buildReal.js の realGame と同じで、
// ちがいは：待ち時間がない（1試合が数秒）・画面が固まらない・種（opt.seed）が同じなら同じ試合・途中の場面は関数でなく opt.sc で渡す・opt.paused() の間は止まって待つ
import { seatJob } from "./build/buildReal.js";
let W = null, off = false, seq = 0;
// 使えない端末では、前の形（見えない画面2つ）で続ける
export const simOk = () => !off && typeof Worker === "function" && typeof __SELF_SIM__ === "string";
export function dropSim() { // 係を片付ける（メモリを空ける）
  if (W) W.terminate();
  W = null;
}
// 本人の端末の覚え（教えた事・学習など）の写し。係の中で書いた物は、その試合の間だけで消える
const storeNow = () => { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } } catch { /* 読めなければ、覚えなしで打つ */ } return o; };
const STUCK = 90; // 返事のない秒数（止めている間は数えない）
// opt：realGame の物（signal・flagsA/B・fixesA/B・joA/B・rec・onEnd・depth）と、seed・first・paused()・sc：{ q, j, n }（並べる場面・最初に選ぶ候補・混ぜ方の種）
export function simGame(a, b, opt = {}) {
  const id = ++seq, t0 = Date.now(), sig = opt.signal;
  return new Promise((ok, ng) => {
    let quiet = 0, hold = false, up = false;
    const done = (f, x, kill) => { clearInterval(t); if (window.__dmlogSelfHoldNow === look) window.__dmlogSelfHoldNow = null; if (hold && W && !kill) W.postMessage({ t: "pause", on: false }); if (sig) sig.removeEventListener("abort", cut); if (kill) dropSim(); f(x); };
    const cut = () => done(ng, new Error("止めました"), true);
    const fail = (m) => { if (!up) off = true; done(ng, Object.assign(new Error(m), { simOff: !up }), true); }; // 一度も動かなかった時だけ、この先も使わない
    const look = () => {
      const p = !!(opt.paused && opt.paused());
      if (p !== hold && W) W.postMessage({ t: "pause", on: (hold = p) });
    };
    const t = setInterval(() => {
      look();
      if (hold) quiet = 0;
      else if (++quiet > STUCK) (up = up || W.ready) ? done(ok, { win: null, why: "止まり", turn: 0, ms: Date.now() - t0 }, true) : fail("係が始まらない");
    }, 1000);
    if (sig && sig.aborted) return cut();
    if (sig) sig.addEventListener("abort", cut);
    try {
      if (!W) W = new Worker(__SELF_SIM__);
      up = !!W.ready;
      const w = W;
      w.onerror = (e) => fail(e.message || "係を読めない");
      w.onmessage = ({ data: m }) => {
        quiet = 0;
        if (m.t === "ready") up = w.ready = true;
        else if (m.t === "err" && (m.id == null || m.id === id)) w.ready ? done(ok, { win: null, why: "エラー", err: m.m, turn: 0, ms: Date.now() - t0 }, true) : fail(m.m);
        else if (m.t === "tick" && m.id === id && opt.onTurn) opt.onTurn(m.turn);
        else if (m.t === "end" && m.id === id) {
          if (m.keep && opt.onEnd) try { opt.onEnd(m.keep.a, m.keep.b, m.out); } catch { /* 振り返れなくても試合の結果は使う */ }
          done(ok, m.out);
        }
      };
      const job = (d, k) => seatJob("g", d, [a, b], { flags: opt["flags" + k] || {}, fixes: opt["fixes" + k], jo: opt["jo" + k], rec: opt.rec });
      w.postMessage({ t: "play", id, a: { name: a.name, cards: a.cards }, b: { name: b.name, cards: b.cards }, jobs: JSON.parse(JSON.stringify({ a: job(a, "A"), b: job(b, "B") })), store: storeNow(), seed: opt.seed || 1, first: opt.first, stage: opt.sc || null, depth: opt.depth || 0, keep: !!opt.onEnd });
      window.__dmlogSelfHoldNow = look; // CPUが考え始めた時は、次の1秒を待たずに止まる（cpuLookBg.js）
      look();
    } catch (e) { fail(String((e && e.message) || e)); }
  });
}
