// tools/selfplay/review.mjs の1人分（fork で動く）：1戦打つ → 負けた側の迷った場面を1つ選ぶ → 同じ配りで打ち直して比べる。答えを送り返す
import { newPair } from "../headless/match.mjs";
import { lookReal } from "../../src/headless/look.js";
import { pickScene, noteSeen, judgeTry, tryKey, cardNames } from "../../src/cpuSelfReview.js";
import { rng } from "../../src/headless/rng.js";
const P = await newPair("g", { look: false }), Q = await newPair("s", { look: false });
process.on("message", async (J) => {
  if (!J) return process.exit(0);
  const t0 = Date.now(), store = { dmlog_cpu_flags: J.flags };
  const seat = (d, me) => ({ ...d, storage: store, rec: J.tries > 0, ...(me ? { fixes: J.fixes.filter(Boolean) } : {}) });
  const r = await P.play({ id: J.id, seed: J.seed, first: J.first, a: seat(J.a, J.me === "a"), b: seat(J.b, J.me === "b"), maxWall: 120 });
  const out = { id: J.id, why: r.why, won: r.why === "決着" ? r.win === J.me : null, hits: P.S[J.me].w.__dmlogFixHit || [], errs: r.errs.length, sec: Math.round((Date.now() - t0) / 1000), tries: [] };
  if (r.why === "決着" && J.tries) {
    const lose = r.win === "a" ? "b" : "a", d = J[lose], foe = J[r.win], done = { ...J.done }, st = { seen: J.seen };
    out.seen = [...noteSeen(st, P.S.a.w.__dmlogRv, J.a.name), ...noteSeen(st, P.S.b.w.__dmlogRv, J.b.name)];
    const recs = P.S[lose].w.__dmlogRv || [], rnd = rng(J.seed * 7 + 3);
    out.recs = recs.length;
    for (let n = 0; n < J.tries; n++) {
      const s = pickScene(recs, d.name, done, rnd, st.seen);
      if (!s) break;
      const x = s.x, key = tryKey(d.name, x, x.toks[s.j]), ds = [];
      done[key] = 1;
      let miss = 0;
      while (!judgeTry(ds) && miss < 3) {
        const a = await lookReal(Q, () => 0.5, { k: x.k, who: x.wid, ids: [x.ids[x.pick], x.ids[s.j]], st: x.st, once: x.once, r: x.r, opp: x.opp, pool: [], known: [], rows: x.rows }, { n: 4, depth: 400, lists: [{ cards: foe.cards, w: 1 }], seed: J.seed * 131 + ds.length * 17 + n * 7 + miss * 1009 + 1, storage: store });
        if (!a) { miss++; continue; }
        a.vals.forEach(([o, v]) => ds.push(v > o ? 1 : v < o ? -1 : 0));
      }
      out.tries.push({ key, deck: d.name, d: cardNames(d.cards), k: x.k, who: x.who, over: x.toks[x.pick], to: x.toks[s.j], s: x.s, ds: ds.length ? ds : [0, 0, 0, 0] });
    }
  }
  out.all = Math.round((Date.now() - t0) / 1000);
  process.send(out);
});
process.send({ ready: 1 });
