// アプリの自己対戦の「画面なしの係」（12-28 ユーザー「試合時間が長すぎて開いている最中に試合数をこなしきれない」）。
// 前は、見えない画面（iframe）を2つ開いて本当の時計で戦わせていたので、1試合のほとんどが待ち時間だった。ここでは同じ部品（SoloPlay・CPU・カードの処理）を、
// 画面とは別の Web Worker の中で、仮の時計（sim.js）で動かす。待ち時間がなく、画面も固まらない。種（seed）とデッキと端末の覚えが同じなら、必ず同じ試合になる。
// まとめ方は tools/self-sim-build.mjs（__seat・__look を先に置く）、呼ぶ側は src/selfSim.js
// 受ける：{ t:"play", id, a, b, seed, jobs, store, first, stage, depth, value } / { t:"pause", on } → 送る：{ t:"ready" }・{ t:"tick", turn }・{ t:"end", id, out, keep } か { t:"err" }
import { makePair, rng } from "./sim.js";
import { makeWindow, NAMES } from "./dom.js";
import { stageBoth } from "./stage.js";
import { gameView } from "./feat.js";
import { winOf } from "../cpuValue.js";
import { REAL_VALUE } from "../realValue.js";

// 同じ文章の normalize("NFKC") を覚えておく（カードの文章を何万回も直すので、これだけで約15%速い。tools/headless/match.mjs と同じ）
{ const o = String.prototype.normalize, M = new Map();
  String.prototype.normalize = function (f) { if (f !== "NFKC") return o.call(this, f); const s = String(this); if (s.length > 3000) return o.call(s, f); let v = M.get(s); if (v === undefined) { if (M.size > 20000) M.clear(); M.set(s, (v = o.call(s, f))); } return v; }; }

const files = new Map();
const fetchPub = async (p) => {
  const n = String(p).replace(/^\//, "");
  if (!/^[\w-]+\.json$/.test(n)) return null; // カードのデータだけ。通信の部屋や記録の置き場には行かない
  if (!files.has(n)) files.set(n, fetch(new URL("/" + n, self.location.origin)).then((r) => (r.ok ? r.text() : null)).catch(() => (files.delete(n), null)));
  return files.get(n);
};
const args = (w) => NAMES.map((n) => w[n]);
const lookWorker = (P, k, base) => class {
  constructor(u) {
    if (!/cpuLookWorker/.test(String(u))) throw new Error("ここでは使わない");
    const w = (this.w = makeWindow({ ...base, shared: {} }));
    w.postMessage = (m) => { const s = JSON.stringify(m); base.setTimeout(() => { if (this.onmessage && !this.dead) this.onmessage({ data: JSON.parse(s) }); }, 450); };
    self.__look(...args(w));
  }
  postMessage(m) { const s = JSON.stringify(m); base.setTimeout(() => { if (!this.dead && this.w.onmessage) this.w.onmessage({ data: JSON.parse(s) }); }, 0); }
  terminate() { this.dead = true; }
};
let pair = null, wake = null, held = null, heldAt = 0, heldMs = 0; // heldMs：この試合で止まっていた時間（打ち切りの時間に数えない）
const getPair = () => (pair = pair || makePair({ load: async (n, w) => self.__seat(...args(w)), fetchPub, tag: "g", Worker: lookWorker }).then((P) => (files.clear(), P)));
const KEEP = ["__dmlogRv", "__dmlogFixHit", "__dmlogJoHit", "__dmlogBook", "__dmlogBookNear"]; // 終わった後に、振り返りと定石が見る物
const plain = (x) => (x == null ? undefined : JSON.parse(JSON.stringify(x)));

async function play(m) {
  const P = await getPair(), side = (k) => ({ name: m[k].name, cards: m[k].cards, storage: m.store });
  heldMs = 0; heldAt = Date.now();
  let on = !m.stage, t0 = 0, v = null, beat = Date.now();
  const r = await P.play({
    seed: m.seed, first: m.stage ? "a" : m.first, a: side("a"), b: side("b"), quiet: true, jobs: m.jobs, maxTurn: 200, get maxWall() { return (m.maxWall || 90) + (heldMs + (held ? Date.now() - heldAt : 0)) / 1000; }, // ふつうは数秒。長く終わらない試合は、あきらめて次へ
    onStep(Q) {
      if (held) return held.then(() => false); // 画面が隠れた・休む時は、ここで止まって待つ
      const n = Date.now();
      if (n - beat > 900) { // 1秒に1回は手を空けて、「止まれ」を受け取れるようにする
        beat = n;
        self.postMessage({ t: "tick", id: m.id, turn: Q.turnOf() });
      }
      if (on && !m.depth) return false;
      const wa = Q.S.a.w, wb = Q.S.b.w;
      if (!on) {
        if (!wa.__dmlogCpuNow || !wb.__dmlogCpuNow) return false;
        const x = wa.__dmlogCpuNow(), y = wb.__dmlogCpuNow();
        wa.__dmlogSim = wa.__dmlogSim || {}; wb.__dmlogSim = wb.__dmlogSim || {}; // 打ち直しの間は、手を比べない（ふつうの判断だけで進める）
        if (!(x.me && !x.busy && !y.busy && x.st.turn > 0 && !x.st.atk && x.st.z.hand.length && y.st.z.deck.length > 20)) return false;
        stageBoth(wa, wb, m.stage.q, m.stage.j, rng(m.stage.n), (nm) => Q.S.b.e.findCard(Q.S.b.e.cardsNow(), nm));
        on = true; t0 = Q.turnOf();
        return false;
      }
      if (Q.turnOf() - t0 >= m.depth) { v = winOf(REAL_VALUE, gameView(Q, "a"), 0); return true; }
      return false;
    },
  });
  const why = r.why === "決着" ? r.reason : v != null ? "途中" : r.why;
  const out = { win: r.why === "決着" ? r.win : null, why, turn: r.turn, first: r.first, ms: Math.round(r.sec * 1000), ...(v != null ? { v } : {}), errs: r.errs.length };
  const keep = v == null && r.why === "決着" && m.keep ? Object.fromEntries(["a", "b"].map((k) => [k, Object.fromEntries(KEEP.map((n) => [n, plain(P.S[k].w[n])]))])) : null;
  P.stop();
  self.postMessage({ t: "end", id: m.id, out, keep });
}
let chain = Promise.resolve();
self.onmessage = (e) => {
  const m = e.data || {};
  if (m.t === "pause") {
    if (m.on && !held) (heldAt = Date.now()), (held = new Promise((r) => (wake = r)));
    else if (!m.on && held) (heldMs += Date.now() - heldAt), (held = null), wake();
  } else if (m.t === "play") chain = chain.then(() => play(m)).catch((x) => self.postMessage({ t: "err", id: m.id, m: String((x && x.stack) || x).slice(0, 500) }));
};
getPair().then(() => self.postMessage({ t: "ready" }), (x) => self.postMessage({ t: "err", m: String((x && x.stack) || x).slice(0, 500) }));
