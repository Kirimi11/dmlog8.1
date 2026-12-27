// tools/selfplay/review.mjs の1人分（fork で動く）：1戦打つ → 両方の席の判断から試す場面を選ぶ → 同じ配りで打ち直して比べる。答えを送り返す
import { newPair } from "../headless/match.mjs";
import { lookReal } from "../../src/headless/look.js";
import { pickScenes, noteGame, cardNames, LOOK } from "../../src/cpuSelfReview.js";
import { winOf } from "../../src/cpuValue.js";
import { REAL_VALUE } from "../../src/realValue.js";
import { rng } from "../../src/headless/rng.js";
const P = await newPair("g", { look: false }), Q = await newPair("s", { look: false });
process.on("message", async (J) => {
  if (!J) return process.exit(0);
  const t0 = Date.now(), store = { dmlog_cpu_flags: J.flags };
  const seat = (d, me) => ({ ...d, storage: store, rec: J.tries > 0, ...(me ? { fixes: J.fixes.filter(Boolean) } : {}) });
  const r = await P.play({ id: J.id, seed: J.seed, first: J.first, a: seat(J.a, J.me === "a"), b: seat(J.b, J.me === "b"), maxWall: 120 });
  const out = { id: J.id, why: r.why, won: r.why === "決着" ? r.win === J.me : null, hits: P.S[J.me].w.__dmlogFixHit || [], errs: r.errs.length, sec: Math.round((Date.now() - t0) / 1000), tries: [] };
  if (r.why === "決着" && J.tries) {
    const st = J.st, D = [J.a, J.b], sides = ["a", "b"].map((k, i) => ({ deck: D[i].name, recs: P.S[k].w.__dmlogRv || [] }));
    out.hyps = sides.map((s) => s.recs.map((x) => ({ k: x.k, who: x.who, toks: x.toks, pv: x.pv, pick: x.pick, open: x.open, over: x.over, fix: x.fix, t: x.t })));
    sides.forEach((s, i) => noteGame(st, s.recs, s.deck, cardNames(D[i].cards)));
    for (const [n, s] of pickScenes(st, sides, J.tries, rng(J.seed * 7 + 3)).entries()) {
      const x = s.x, me = D[s.side], foe = D[1 - s.side];
      const a = await lookReal(Q, (G, me) => winOf(REAL_VALUE, G, me), { k: x.k, who: x.wid, ids: [x.ids[s.o], x.ids[s.j]], st: x.st, once: x.once, r: x.r, opp: x.opp, pool: [], known: [], rows: x.rows }, { n: J.pairs || 1, min: J.pairs || 1, depth: s.full ? 400 : LOOK, lists: [{ cards: foe.cards, w: 1 }], seed: J.seed * 131 + n * 7 + 1, storage: store });
      if (a) out.tries.push({ key: s.key, deck: me.name, full: s.full, ds: a.vals.map(([o, v]) => v - o) });
      else out.miss = (out.miss || 0) + 1;
    }
  }
  out.all = Math.round((Date.now() - t0) / 1000);
  process.send(out);
});
process.send({ ready: 1 });
