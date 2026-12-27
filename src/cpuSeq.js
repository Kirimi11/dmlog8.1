// 自分で見つけたくり返しの手順を、対戦で打つ（探し方は tools/selfplay/hunt.mjs）。SoloPlay.jsx の drv と同じ約束で答える。
// 手順：{ d: デッキ, bt:[場に要る札], free: 始めるのに要るマナ, pre:[{ t, toks }], cyc:[{ t, toks }] }。t は "h:札"（手札から）か "m:札"（マナから）、toks はそのあとの選択。
// 見るのは自分の手札・マナ・場だけ（山札の並びや相手の手札は見ない）
const cnt = (l) => l.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {});
const has = (a, b) => { const m = cnt(a); return b.every((x) => m[x]-- > 0); };
const view = (s) => { const nm = (z) => s.z[z].map((i) => s.cards[i].n); return { hand: nm("hand"), mana: nm("mana"), bt: nm("battle"), free: s.z.mana.filter((i) => !s.cards[i].tap).length }; };
const phi = (v) => v.free + 0.5 * (v.hand.length + v.mana.length) + 0.1 * v.bt.length;
const bare = (t) => t.slice(2);
// 始められるか：場の札・使えるマナ・使う札（手順の中で同じ札が戻ってくるので、1周目に要る種類だけ見る）
export function seqReady(q, v) {
  if (v.free < q.free || !has(v.bt, q.bt)) return false;
  const own = [...v.hand, ...v.mana], first = [...new Set([...q.pre, ...q.cyc].map((c) => bare(c.t)))];
  return first.every((n) => own.includes(n));
}
export function seqDrive(seqs, { maxLap = 14, log = null } = {}) {
  let turn = null, act = null, step = null, at = 0, laps = 0, full = null, dead = new Set();
  const next = (toks) => { if (!step) return 0; for (let i = at; i < step.toks.length; i++) { const j = toks.indexOf(step.toks[i]); if (j >= 0) return (at = i + 1), j; } return 0; };
  const pick = (toks, c) => { const j = toks.indexOf(c.t); return j >= 0 ? j : toks.findIndex((x) => bare(x) === bare(c.t) && x !== "-"); };
  return (k, toks, st) => {
    if (turn !== st.turn) (turn = st.turn), (act = null), (step = null), (laps = 0), (full = null), (dead = new Set());
    if (k === "f" || k === "t") return next(toks);
    if (k === "c") { // 部品はマナに置かない（ほかに置ける札がある時）
      const v = view(st), q = seqs.find((x) => seqReady({ ...x, free: Math.max(0, x.free - 1) }, v)); if (!q) return 0;
      const need = [...q.pre, ...q.cyc].map((c) => bare(c.t)), n = cnt(v.hand); if (!need.includes(toks[0]) || n[toks[0]] > 1) return 0;
      const j = toks.findIndex((x) => !need.includes(x)); return j > 0 ? j : 0;
    }
    if (k !== "u") return 0;
    step = null; at = 0;
    const v = view(st);
    if (act) {
      const l = act.in ? act.q.cyc : act.q.pre;
      if (act.i >= l.length) { if (act.in) { laps++; const p = phi(v); if (p <= act.base + 1e-9) act = null, (full = p); // もう増えない：札を使って減ったら、また始める
           else act = { ...act, i: 0, base: p }; } else act = { ...act, in: 1, i: 0, base: phi(v) - 1 }; }
    }
    for (let g = 0; g < 2; g++) {
      if (!act) { if (laps >= maxLap || (full != null && phi(v) > full - 1.5)) return 0; full = null; const q = seqs.find((x) => !dead.has(x) && seqReady(x, v)); if (!q) return 0; act = { q, in: q.pre.length ? 0 : 1, i: 0, base: phi(v) - 1 }; if (log) log("始め", q); }
      const c = (act.in ? act.q.cyc : act.q.pre)[act.i], j = c ? pick(toks, c) : -1;
      if (j >= 0) { act.i++; step = c; return j; }
      if (!act.in) { act = { ...act, in: 1, i: 0 }; const c2 = act.q.cyc[0], j2 = pick(toks, c2); if (j2 >= 0) { act.i = 1; step = c2; return j2; } } // 入口の札が要らない（もう手札にある）時
      dead.add(act.q); act = null;
    }
    return 0;
  };
}
// 見つけた手順から、部品を集めて場にそろえる計画を作る（cpuIntro.js の INTROS と同じ形）
export function seqPlan(q) {
  if (!q || !q.bt.length) return null;
  const key = q.bt[0], n = q.bt.filter((x) => x === key).length;
  return { id: "seq", auto: true, name: "見つけた手順", key, mana: Math.max(q.free, 4), parts: [{ n: key, need: n, zone: ["battle", "hand"] }, ...[...new Set(q.cyc.map((c) => bare(c.t)))].map((x) => ({ n: x, need: 1, zone: ["hand", "mana"] }))], manaMax: n };
}
