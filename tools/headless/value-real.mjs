// 形勢の判断（src/cpuValue.js と同じ形の小さなネット）を、本物の試合の記録（bench.mjs --rec の rec）で学び直す
//   node tools/headless/value-real.mjs 記録.jsonl[,記録2.jsonl] [出力.json]   学ばない試合（2割）で、前の重みとくらべた当たり具合を出す
import fs from "node:fs";
await import("../cpu-rl/common.mjs");
const { findCard } = await import("../cpu-cards.mjs");
const { simCard } = await import("../../src/cpuSim.js");
const V = await import("../../src/cpuValue.js");
const sc = new Map(), card = (n) => { let c = sc.get(n); if (c === undefined) sc.set(n, (c = simCard(findCard(n)) || { n, cost: 0, tags: {} })); return c; };
export const toG = (r, me) => { // rec の1行 → me から見た G（valueFeat の形）
  const s = me === "a" ? [r[1], r[2]] : [r[2], r[1]];
  return { P: s.map((x) => ({ turn: x.t, hand: x.h.map((n) => ({ c: card(n) })), mana: x.m, grave: x.g, shield: { length: x.s }, deck: { length: x.d }, board: x.b.filter((y) => !y[3]).map((y) => { const c = card(y[0]); return { c: y.length > 5 ? { ...c, power: y[5] || c.power, brk: y[6] || c.brk } : c, n: y[0], tap: y[1], sick: y[2] }; }) })), first: 0, T: r[0] === me ? 0 : 1 };
};
const games = process.argv[2].split(",").flatMap((f) => fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))).filter((g) => g.why === "決着" && g.rec);
const rows = (gs) => gs.flatMap((g) => g.rec.flatMap((r) => ["a", "b"].map((me) => ({ f: V.valueFeat(toG(r, me), 0), y: g.win === me ? 1 : -1, t: Math.max(r[1].t, r[2].t) }))));
const h = (g) => [...(g.a + g.b + g.seed)].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 7) % 5; // 同じ組・同じ種の試合は同じ側に
const te = rows(games.filter((g) => h(g) === 0)), tr = rows(games.filter((g) => h(g) !== 0));
const fwd = (m, f) => { let o = m.b2; for (let i = 0; i < m.w1.length; i++) { let z = m.b1[i]; for (let j = 0; j < f.length; j++) z += m.w1[i][j] * f[j]; o += m.w2[i] * Math.tanh(z); } return Math.tanh(o); };
const ev = (m, S) => { let a = 0, l = 0, br = 0; const p = S.map((s) => { const y = fwd(m, s.f), q = Math.min(0.999, Math.max(0.001, (y + 1) / 2)), t = s.y > 0 ? 1 : 0; a += (q > 0.5) === !!t; l -= Math.log(t ? q : 1 - q); br += (q - t) ** 2; return [q, t]; }).sort((x, y) => x[0] - y[0]); let r = 0, pos = 0; p.forEach((x, i) => { if (x[1]) (r += i + 1), pos++; }); const neg = p.length - pos; return `当たり${((a / S.length) * 100).toFixed(1)}%・ずれ${(l / S.length).toFixed(3)}・ばらつき${(br / S.length).toFixed(3)}・AUC${((r - (pos * (pos + 1)) / 2) / (pos * neg)).toFixed(3)}`; };
console.log(`試合${games.length}・学ぶ${tr.length}・試す${te.length}`);
const old = V.cleanValue(JSON.parse(fs.readFileSync(new URL("../../public/cpu-value.json", import.meta.url))));
console.log("前の重み：", ev(old, te));
let best = null;
const rng = (() => { let a = 5; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
for (const [name, m0, lr] of [["前の重みから学び足し", old, 0.02], ["はじめから", V.newValue(3), 0.05]]) {
  const m = JSON.parse(JSON.stringify(m0));
  for (let e = 0; e < 12; e++) { V.trainValue(m, tr, { lr: lr * (e < 6 ? 1 : 0.3), epochs: 2, rng }); }
  console.log(name + "：", ev(m, te), "（学んだ分", ev(m, tr) + "）");
  if (!best || +ev(m, te).match(/ずれ([\d.]+)/)[1] < best.l) best = { l: +ev(m, te).match(/ずれ([\d.]+)/)[1], m };
}
[[1, 3], [4, 5], [6, 99]].forEach(([a, b]) => console.log(`  ${a}〜${b}ターン目：`, ev(best.m, te.filter((s) => s.t >= a && s.t <= b))));
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify({ ...best.m, w1: best.m.w1.map((r) => r.map((x) => +x.toFixed(4))), n: tr.length }));
