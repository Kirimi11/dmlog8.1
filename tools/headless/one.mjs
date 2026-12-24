// bench.mjs から呼ぶ：何試合かを1つの Node で続けて打つ（部品を読み直さないので速い。同じまとまりを同じ順で打てば必ず同じ結果）。環境変数 JOBS＝[…]、OPT＝{ look, hook, rec, only }
// hook：{ setup(P), job(J) } を出す .mjs（試したい仕組みを差しこむ）。rec：ターンの変わり目ごとの盤面を残す（形勢の判断の学び直し用）
import fs from "node:fs";
import { newPair } from "./match.mjs";
const JOBS = JSON.parse(process.env.JOBS), O = JSON.parse(process.env.OPT || "{}");
const H = O.hook ? await import(O.hook) : null;
const P = await newPair("g", { look: O.look });
if (H && H.setup) await H.setup(P, O);
// 盤面の写し（両方の本当の盤面）：[番の人, ターン, {a}, {b}]
export const shot = (P) => ["a", "b"].map((k) => { const s = P.S[k].w.__dmlogCpuNow().st, c = s.cards; return { t: s.turn, h: s.z.hand.map((i) => c[i].n), m: s.z.mana.map((i) => c[i].n), s: s.z.shield.length, d: s.z.deck.length, g: s.z.grave.map((i) => c[i].n), b: s.z.battle.map((i) => [c[i].n, c[i].tap ? 1 : 0, c[i].bt === s.turn ? 1 : 0, c[i].up === false || (c[i].seal || []).length ? 1 : 0, (c[i].under || []).length]) }; });
if (O.miss) globalThis.__dmlogClick = (e) => { const t = String(e.innerText || "").replace(/\s+/g, "").replace(/《[^》]*》/g, "《》").replace(/\d+/g, "0").slice(0, 22); for (const k of ["a", "b"]) { const w = P.S[k].w; if (w.document.body.contains ? w.document.body.contains(e) : true) { const B = w.__dmlogBtn; if (B) (B["押|" + t] = B["押|" + t] || [0, 0])[1]++; } } };
for (const J of JOBS) {
  if (H && H.job) await H.job(J, P);
  if (O.miss) for (const k of ["a", "b"]) { P.S[k].w.__dmlogMiss = []; P.S[k].w.__dmlogBtn = {}; }
  const rec = [];
  let tn = 0;
  const u = J.onStep;
  if (O.rec) J.onStep = (Q) => { const r = Q.room(), n = r ? r.log.length : 0; if (n !== tn) { for (let i = tn; i < n; i++) if (r.log[i].t === "turn" && Q.S.b.w.__dmlogCpuNow) rec.push([r.log[i].from === "p1" ? "b" : "a", ...shot(Q)]); tn = n; } return u ? u(Q) : false; };
  const { lab, ...r } = await P.play(J);
  if (O.lab || r.why !== "決着" || r.errs.length || O.only === J.id) r.lab = { a: lab.a.slice(O.only || O.lab ? -400 : -25), b: lab.b.slice(O.only || O.lab ? -400 : -25) };
  if (O.miss) { r.miss = Object.fromEntries(["a", "b"].map((k) => [k, P.S[k].w.__dmlogMiss || []])); r.btn = P.S.a.w.__dmlogBtn ? { a: P.S.a.w.__dmlogBtn, b: P.S.b.w.__dmlogBtn } : null; }
  if (O.lab) r.tr = Object.fromEntries(["a", "b"].map((k) => [k, (P.S[k].w.__dmlogCpuTrace || []).map((e) => [e.t, e.a, String(e.n || "").split("／")[0], e.why || e.tgt || (e.pick ? String(e.pick) : ""), e.lethal ? "とどめ" : "", e.look ? "look" : "", e.edge == null ? "" : e.edge, O.only ? JSON.stringify(e) : ""].join(" ").trim())])); // 判断の記録（攻撃しない理由など）
  if (O.lab) r.kit = Object.fromEntries(["a", "b"].map((k) => [k, ((P.S[k].w.__dmlogCpuLoopKit || (P.S[k].w.top || {}).__dmlogCpuLoopKit || {}).log || []).slice(-60)]));
  if (H && H.stats) r.hook = H.stats();
  fs.writeSync(1, "\nRESULT " + JSON.stringify({ id: J.id, ...r, ...(O.rec ? { rec } : {}) }) + "\n");
  if (O.only === J.id) break;
}
process.exit(0);
