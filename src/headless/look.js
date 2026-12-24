// 本物の処理の先読み（2026-12-24）：考えている場面を、画面なしの対戦（sim.js）2人分にそのまま並べ、候補の手ごとに同じ配りで何ターンか進めて、形勢で比べる。
// 簡単な先読み（src/cpuLook.js）との違い：カードの効果・誘発・相手の動きが本物の対戦と同じ。見えないカード（相手の手札・シールド・山札、自分の山札とシールド）は毎回混ぜなおす。
import { rng } from "./sim.js";
import { put, reshuffle } from "./stage.js";
import { gameView } from "./feat.js";
const clone = (x) => JSON.parse(JSON.stringify(x));
const cut = (n) => String(n || "");
// 相手のデッキの見当：見えたカード（vis。枚数つきの並び）と、知っているデッキ（lists：[{ cards:[{n,q}], w }]）から、合っていそうなものを確率で選ぶ（毎回選びなおす）
// dl（前の対戦で見えたデッキリスト）や、読めたデッキ（pool が十分ある時）があればそれを使う。返り値：乱数 → [{ n, q }]（見えたカードは必ず入る）
export function deckGuess(vis, pool, lists) {
  const seen = {};
  for (const n of vis) seen[n] = (seen[n] || 0) + 1;
  const merge = (cards) => { const m = { ...seen }; for (const c of cards) m[c.n] = Math.max(m[c.n] || 0, +c.q || 1); return Object.entries(m).map(([n, q]) => ({ n, q })); };
  if (pool.length >= 15) { const m = {}; for (const n of [...vis, ...pool]) m[n] = (m[n] || 0) + 1; return () => Object.entries(m).map(([n, q]) => ({ n, q })); }
  const names = Object.keys(seen);
  const ws = lists.map((d) => { const has = new Set(d.cards.map((c) => c.n)); return names.reduce((w, n) => w * (has.has(n) ? 1 : 0.03), d.w || 1); });
  const tot = ws.reduce((a, b) => a + b, 0);
  if (!tot) return () => { const m = merge([]); while (m.reduce((s, c) => s + c.q, 0) < 40 && m.length) m.forEach((c) => c.q++); return m; };
  return (rnd) => { let x = rnd() * tot, j = 0; while (j < ws.length - 1 && (x -= ws[j]) > 0) j++; return merge(lists[j].cards); };
}
// P：makePair の物（見張りなし・先読みなし）。win(G, me)：形勢（me の勝つ見込み 0〜1）。q：SoloPlay の lookPick が作る場面
export async function lookReal(P, win, q, o = {}) {
  const T0 = Date.now(), N = o.n || 4, depth = o.depth || 2, K = q.ids.length, sum = new Array(K).fill(0), seed = (o.seed || 1) >>> 0;
  const os = q.opp || {}, vis = [...(os.battle || []).map((x) => x && x.n), ...(os.mana || []).map((x) => x && x.n), ...(os.grave || []), ...(os.shield || [])].filter(Boolean).map(cut);
  const guess = deckGuess(vis, q.pool || [], o.lists || []);
  const all = [];
  let done = 0, bad = 0;
  for (let i = 0; i < N; i++) {
    if (i >= (o.min || 2) && o.ms && Date.now() - T0 > o.ms) break;
    const vals = [], odeck = guess(rng(seed + i * 31337 + 5));
    for (let j = 0; j < K; j++) {
      const rnd = rng(seed + i * 7919); // 同じ i なら、どの候補も同じ配り
      let on = 0, on0 = 0, t0 = 0, v = null;
      const res = await P.play({
        seed: (seed + i * 104729) >>> 0, first: "a", guide: false, maxTurn: 200, maxWall: 20,
        a: { name: "先読み", cards: q.rows, storage: o.storage || {} }, b: { name: "相手", cards: odeck, storage: o.storage || {} },
        onStep(Q) {
          const wa = Q.S.a.w, wb = Q.S.b.w;
          if (!wa.__dmlogCpuNow || !wb.__dmlogCpuNow) { if (o.dbg && Q.C.now > 60000 && !on0) { on0 = 1; o.dbg({ no: [!!wa.__dmlogCpuNow, !!wb.__dmlogCpuNow], b: wb.document.body.textContent.slice(0, 400), job: wb.localStorage.getItem("dmlog_cpu_job").slice(0, 800) }); } return false; }
          if (!on) {
            const x = wa.__dmlogCpuNow();
            if (!(x.me && x.st.turn === 1 && !x.busy && x.st.z.hand.length)) { if (o.dbg && Q.C.now > 60000 && !on0) { on0 = 1; o.dbg({ me: x.me, turn: x.st.turn, busy: x.busy, hand: x.st.z.hand.length, deck: x.st.z.deck.length, fx: wa.document.querySelectorAll("button").map((b) => b.textContent).join("|").slice(0, 300), btm: (wb.__dmlogCpuNow().st.z.hand || []).length, bt: wb.document.querySelectorAll("button").map((b) => b.textContent).join("|").slice(0, 300) }); } return false; }
            const y = wb.__dmlogCpuNow(), fb = (nm) => Q.S.b.e.findCard(Q.S.b.e.cardsNow(), nm);
            wa.__dmlogSim = { force: q.k !== "f" ? { k: q.k, who: q.who, id: q.ids[j] } : q.opts[j] ? { k: "f", clicks: clone(q.opts[j]) } : null };
            wb.__dmlogSim = {};
            wb.__dmlogCpuLoad(put(clone(y.st), fb, { turn: os.turn || q.st.turn, hand: q.known || [], handN: os.hand || 0, mana: (os.mana || []).filter((m) => m && m.n), battle: (os.battle || []).filter((b) => b && b.n).map((b) => ({ n: b.n, tap: b.tap, un: b.u || 0 })), shield: Array.isArray(os.shield) ? os.shield.length : 5, grave: (os.grave || []).filter(Boolean), deckN: typeof os.deck === "number" ? os.deck : 25 }));
            wa.__dmlogCpuLoad(reshuffle(clone(q.st), rnd), { once: q.once, r: q.r, ...(q.fx ? { fx: clone(q.fx) } : {}) });
            on = 1; t0 = Q.turnOf();
            return false;
          }
          if (Q.turnOf() - t0 >= depth) { v = win(gameView(Q, "a"), 0); return true; }
          return false;
        },
      });
      if (v == null && res.why === "決着") v = res.win === "a" ? 1 : 0;
      if (v == null || (o.dbg && res.errs.length)) { bad++; if (o.dbg) o.dbg({ why: res.why, errs: res.errs, lab: res.lab.a.slice(-12), on }); }
      vals.push(v);
    }
    if (vals.some((x) => x == null)) { if (bad > 3) break; continue; }
    vals.forEach((x, j) => (sum[j] += x));
    all.push(vals);
    done++;
  }
  P.stop();
  if (!done) return null;
  const rate = sum.map((x) => x / done);
  let best = 0;
  rate.forEach((x, j) => { if (x > rate[best] + (best === 0 ? o.margin || 0 : 0)) best = j; });
  return { best, rate, n: done * 4, vals: all, real: 1, ms: Date.now() - T0 };
}
