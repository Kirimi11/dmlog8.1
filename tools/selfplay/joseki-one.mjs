// tools/selfplay/joseki.mjs の1人分（fork で動く）：1戦打って、勝ち負け・判断の短い記録・定石で手が変わった数を返す
import { newPair } from "../headless/match.mjs";
import { gameView } from "../../src/headless/feat.js";
import { winOf } from "../../src/cpuValue.js";
import { REAL_VALUE } from "../../src/realValue.js";
import { digest } from "../../src/cpuJosekiLearn.js";
let P = null;
process.on("message", async (J) => {
  P = P || (await newPair("g", { look: J.look ? undefined : false }));
  const store = { dmlog_cpu_flags: J.flags, dmlog_tier_samples: J.tier, ...(J.storage || {}) };
  const seat = (d, k) => ({ name: d.name, cards: d.cards, storage: store, rec: !!J.rec, ...(J.jo && J.jo[k] ? { jo: [J.jo[k]] } : {}) });
  // vt：ターンごとの形勢（席 a の勝つ見込み。番の変わり目に見る。[ターン, 見込み]）。勝ち負けだけより早く差が見える
  const vt = [];
  let tn = 0;
  const onStep = J.vt ? (Q) => { const t = Q.turnOf(); if (t !== tn && Q.S.a.w.__dmlogCpuNow && Q.S.b.w.__dmlogCpuNow) { tn = t; try { vt.push([t, +winOf(REAL_VALUE, gameView(Q, "a"), 0).toFixed(3)]); } catch { /* まだ盤面がない */ } } return false; } : undefined;
  let r;
  try { r = await P.play({ id: J.id, seed: J.seed, first: J.first, a: seat(J.a, "a"), b: seat(J.b, "b"), maxWall: 120, onStep }); } catch (e) { r = { why: "エラー", errs: [String(e)] }; }
  const W = (k) => P.S[k].w;
  process.send({ id: J.id, why: r.why, win: r.why === "決着" ? r.win : null, turn: r.turn, errs: (r.errs || []).length, sec: r.sec, ...(J.vt ? { vt } : {}), hit: { a: W("a").__dmlogJoHit || {}, b: W("b").__dmlogJoHit || {} }, ...(J.rec ? { dg: { a: digest(W("a").__dmlogRv), b: digest(W("b").__dmlogRv) } } : {}) });
});
process.send({ ready: 1 });
