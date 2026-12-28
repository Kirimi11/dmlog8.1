// tools/selfplay/book-lib.mjs の1人分（fork で動く）：ループのデッキ（席は J.me）で1戦打ち、盤面がそろって回した番・回せなかった訳を返す
import { newPair } from "../headless/match.mjs";
import { whyNot } from "../../src/cpuBookPlan.js";
let P = null;
process.on("message", async (J) => {
  P = P || (await newPair("g", { look: J.look ? undefined : false }));
  const seat = (d, k) => ({ name: d.name, cards: d.cards, storage: { dmlog_cpu_flags: J.flags[k], ...(J.tier ? { dmlog_tier_samples: J.tier } : {}) } });
  let r;
  try { r = await P.play({ id: J.id, seed: J.seed, first: J.first, a: seat(J.a, "a"), b: seat(J.b, "b"), maxWall: 90 }); } catch (e) { r = { why: "エラー", errs: [String((e && e.stack) || e).slice(0, 300)] }; }
  const w = P.S[J.me].w, runs = (w.__dmlogBook || []).map((x) => ({ id: x.id, t: x.turn, ok: !!x.ok, laps: x.laps || 0, why: String(x.why || "").slice(0, 60) })), near = w.__dmlogBookNear || null;
  let end = {};
  try { const s = w.__dmlogCpuNow && w.__dmlogCpuNow().st; if (s && s.z) end = Object.fromEntries(["hand", "battle", "mana", "grave"].map((z) => [z, s.z[z].map((i) => s.cards[i].n)])); } catch { /* 盤面が残っていない */ }
  process.send({ id: J.id, why: r.why, win: r.why === "決着" ? r.win : null, turn: r.turn, errs: (r.errs || []).slice(0, 2).map((e) => String(e).slice(0, 200)), sec: r.sec, runs, near, not: runs.some((x) => x.ok) ? "" : whyNot(near, end) });
});
process.send({ ready: 1 });
