// tools/selfplay/joseki.mjs の1人分（fork で動く）：1戦打って、勝ち負け・判断の短い記録・定石で手が変わった数を返す
import { newPair } from "../headless/match.mjs";
import { digest } from "../../src/cpuJosekiLearn.js";
let P = null;
process.on("message", async (J) => {
  P = P || (await newPair("g", { look: J.look ? undefined : false }));
  const store = { dmlog_cpu_flags: J.flags, dmlog_tier_samples: J.tier, ...(J.storage || {}) };
  const seat = (d, k) => ({ name: d.name, cards: d.cards, storage: store, rec: !!J.rec, ...(J.jo && J.jo[k] ? { jo: [J.jo[k]] } : {}) });
  let r;
  try { r = await P.play({ id: J.id, seed: J.seed, first: J.first, a: seat(J.a, "a"), b: seat(J.b, "b"), maxWall: 120 }); } catch (e) { r = { why: "エラー", errs: [String(e)] }; }
  const W = (k) => P.S[k].w;
  process.send({ id: J.id, why: r.why, win: r.why === "決着" ? r.win : null, turn: r.turn, errs: (r.errs || []).length, sec: r.sec, hit: { a: W("a").__dmlogJoHit || {}, b: W("b").__dmlogJoHit || {} }, ...(J.rec ? { dg: { a: digest(W("a").__dmlogRv), b: digest(W("b").__dmlogRv) } } : {}) });
});
process.send({ ready: 1 });
