// 負けた試合の分かれ目に戻って、別の手を試す（tools/selfplay/plan-learn.mjs から fork）。1戦打つ → 負けたら、形勢がいちばん落ちた前後の自分の判断を選ぶ → 同じ配りで、選んだ手と別の手を何度も進めて比べる
import { newPair } from "../headless/match.mjs";
import { lookReal } from "../../src/headless/look.js";
import { winOf } from "../../src/cpuValue.js";
import { REAL_VALUE } from "../../src/realValue.js";
import { digest } from "../../src/cpuJosekiLearn.js";
let P = null, Q = null;
const val = (G, me) => winOf(REAL_VALUE, G, me);
process.on("message", async (J) => {
  P = P || (await newPair("g", { look: undefined })); Q = Q || (await newPair("s", { look: false }));
  const store = { dmlog_cpu_flags: J.flags, dmlog_tier_samples: J.tier }, seat = (d) => ({ name: d.name, cards: d.cards, storage: store, rec: true });
  let r; try { r = await P.play({ id: J.id, seed: J.seed, first: J.first, a: seat(J.a), b: seat(J.b), maxWall: 120 }); } catch (e) { r = { why: "エラー" }; }
  const out = { id: J.id, why: r.why, win: r.why === "決着" ? r.win : null, turn: r.turn, tp: [], dg: { a: digest(P.S.a.w.__dmlogRv) } };
  if (r.why === "決着" && r.win === "b" && J.tp !== false) {
    const R = (P.S.a.w.__dmlogRv || []).filter((x) => x.st && ["u", "c"].includes(x.k) && x.ids.length > 1), nm = (x, j) => (x.ids[j] === -1 || !x.st.cards[x.ids[j]] ? "-" : x.st.cards[x.ids[j]].n);
    const one = (x, ids, n, seed) => lookReal(Q, val, { k: x.k, who: x.wid, ids, st: x.st, once: x.once, r: x.r, opp: x.opp, pool: [], known: [], rows: x.rows }, { n, min: n, depth: 3, lists: [{ cards: J.b.cards, w: 1 }], seed, storage: store });
    // 各ターンの最初の判断での見込み（選んだ手のまま進めた時）→ いちばん落ちたターンの前
    const T = [...new Map(R.filter((x) => x.k === "u").map((x) => [x.turn, x]).reverse()).values()].reverse().slice(0, 7), v = [], t0 = Date.now(), late = () => Date.now() - t0 > (J.ms || 75000); // 1試合の打ち直しは75秒まで
    for (const x of T) { const a = late() ? null : await one(x, [x.ids[x.pick]], 2, J.seed + x.turn); v.push(a ? a.vals.reduce((s, y) => s + y[0], 0) / a.vals.length : null); }
    let bi = 0, bd = -1; for (let i = 0; i < T.length; i++) { const nx = i + 1 < T.length ? v[i + 1] : 0, d = v[i] == null || nx == null ? -1 : v[i] - nx; if (d > bd) (bd = d), (bi = i); }
    if (T.length) {
      const t = T[bi].turn, L = R.filter((x) => x.turn === t).slice(0, 3);
      for (const x of L) {
        if (late()) break;
        const alt = x.ids.map((id, j) => j).filter((j) => j !== x.pick && nm(x, j) !== nm(x, x.pick)).filter((j, i, l) => l.findIndex((q) => nm(x, q) === nm(x, j)) === i).slice(0, 2);
        if (!alt.length) continue;
        const a = await one(x, [x.pick, ...alt].map((j) => x.ids[j]), J.n || 5, J.seed * 3 + x.turn);
        if (a) out.tp.push({ k: x.k, t: x.t, drop: +bd.toFixed(3), over: nm(x, x.pick), alt: alt.map((j, i) => ({ to: nm(x, j), d: +(a.vals.reduce((s, y) => s + y[i + 1] - y[0], 0) / a.vals.length).toFixed(3) })), hand: x.st.z.hand.length });
      }
    }
  }
  process.send(out);
});
process.send({ ready: 1 });
