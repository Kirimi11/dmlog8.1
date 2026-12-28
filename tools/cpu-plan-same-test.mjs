// 先読みの計画（src/cpuPlan.js）を速くしても（12-28）、答えが同じか：文明の払い方は1枚ずつ割り当てる civFit と、計画は「全部作って並べかえる」素直な形と、でたらめな手札・マナで比べる
//   node tools/cpu-plan-same-test.mjs [前の版の cpuPlan.js（あれば、そちらとも全部比べる）]
import { makePlan } from "../src/cpuPlan.js";
import { rng } from "../src/headless/rng.js";
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const CV = ["火", "水", "自然", "光", "闇"], R = ["", "fin", "removal", "boost", "combo", "key"], TG = ["removal", "creature", "draw", "boost", "handes", "blocker"];
export const make = (r) => {
  const pick = (l) => l[Math.floor(r() * l.length)], civ = () => { const n = r() < 0.08 ? 0 : r() < 0.6 ? 1 : 1 + Math.floor(r() * 4), s = new Set(); while (s.size < n) s.add(pick(CV)); return [...s]; };
  const kinds = Array.from({ length: 3 + Math.floor(r() * 9) }, (_, i) => ({ n: pick(["ア", "カ", "サ", "《", "A", "ー"]) + i, cost: Math.floor(r() * 9), civ: civ(), tags: Object.fromEntries(TG.filter(() => r() < 0.25).map((t) => [t, 1])), role: r() < 0.5 ? "" : pick(R) }));
  const hand = Array.from({ length: Math.floor(r() * 12) }, (_, i) => { const k = pick(kinds); return { ...k, id: "c" + i, ...(r() < 0.05 ? { dead: 1 } : {}) }; }), mana = Array.from({ length: Math.floor(r() * 9) }, civ), roles = Object.fromEntries(kinds.map((k) => [k.n, k.role])), turn = 1 + Math.floor(r() * 8);
  const combo = {}; if (r() < 0.5) for (let i = 0; i < 4; i++) combo[pick(kinds).n + "→" + pick(kinds).n] = 1 + Math.floor(r() * 4);
  const want = {}; if (r() < 0.3) want[pick(kinds).n] = turn + Math.floor(r() * 3);
  const opt = { turn, role: (n) => roles[n] || "", combo, ...(r() < 0.5 ? { ocr: Math.floor(r() * 3) } : {}), ...(r() < 0.3 ? { free: Math.floor(r() * (mana.length + 1)) } : {}), ...(Object.keys(want).length ? { want } : {}), ...(r() < 0.3 ? { horizon: 2 + Math.floor(r() * 3) } : {}), ...(r() < 0.2 ? { beam: 1 + Math.floor(r() * 8) } : {}), dq: Object.fromEntries(kinds.map((k) => [k.n, 1 + Math.floor(r() * 4)])) };
  return [hand, mana, r() < 0.3, opt];
};
const str = (p) => JSON.stringify(p && { ...p, at: 0 });
const N = 1500, r = rng(11), old = process.argv[2] ? (await import(process.argv[2])).makePlan : null;
let same = 0, n = 0, tN = 0, tO = 0, first = "", chk = 0;
for (let i = 0; i < (old ? 6000 : N); i++) {
  const a = make(r), t0 = performance.now(), p = makePlan(...a), t1 = performance.now(); tN += t1 - t0;
  // 前の計画をつないだ形も
  const b = [a[0].slice(1), a[1], a[2], { ...a[3], prev: p, turn: a[3].turn }], p2 = makePlan(...b);
  if (old) { const t2 = performance.now(), q = old(...a); tO += performance.now() - t2; for (const [x, y] of [[p, q], [p2, old(...b)]]) { n++; if (str(x) === str(y)) same++; else first = first || JSON.stringify({ a, x, y }); } }
  chk = (chk * 31 + [...str(p) + str(p2)].reduce((s, c) => (s * 33 + c.charCodeAt(0)) >>> 0, 7)) >>> 0;
}
if (old) ok(same === n, `前の版と同じ答え ${same}/${n}（1回 ${(tO / 6000).toFixed(2)}ms → ${(tN / 6000).toFixed(2)}ms）${first.slice(0, 1500)}`);
else ok(chk === CHECK(), `でたらめな${N}場面×2の計画が、速くする前の版（94bede24）と同じ（${chk}）`);
function CHECK() { return 1594898055; }
console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
