// TopTier の動画のまとめ（src/data/toptierGuides.js → cpuGuide.js の builtinGuide）を入れたデッキの CPU と、入れないデッキの CPU を対戦させる（Node）。
// node tools/cpu-rl/tt-guide-eval.mjs [戦数=4000] [seed の始め=700000]
// まとめに合うデッキ（tools/cpu-rl/decks.json）を A が使い、B はどのデッキでも入れない。数えるのは A のデッキにまとめがある試合だけ。
import { Sim, Train, lookup, DECKS, seeded } from "./common.mjs";
const G = await import(new URL("../../src/cpuGuide.js", import.meta.url).href);
const [nS = "4000", s0 = "700000"] = process.argv.slice(2);
if (process.env.MODE) globalThis.__ttGuideMode = process.env.MODE; // 確かめる用：slim（既定）・full・text・noWant
const plain = Train.prepDecks(DECKS, lookup);
const names = (d) => [...new Set(d.names)];
const hit = plain.map((d) => G.builtinGuide(names(d)));
plain.forEach((d, i) => hit[i] && console.log(`${d.name} → ${hit[i].arch}`));
// 入れる：localStorage（common.mjs のかわり）に CPUへの動き方を書いてから、もう一度読み取る
const D = await import(new URL("../../src/cpuDeck.js", import.meta.url).href);
const drop = (process.env.DROP || "").split(",").filter(Boolean); // 確かめる用：roles,want,combos,type を外す
for (let i = 0; i < plain.length; i++) {
  if (!hit[i]) continue;
  const nm = names(plain[i]);
  await G.learnGuide({ name: plain[i].name, cards: nm.map((n) => [n, 1]) }, { builtinOnly: true });
  if (drop.length) D.editDeckTeach(nm, (l) => l.map((x) => (x.src === "guide" ? { ...x, ...Object.fromEntries(drop.map((k) => [k, k === "combos" ? [] : k === "type" ? "" : {}])) } : x)));
}
const taught = Train.prepDecks(DECKS, lookup);
const idx = plain.map((_, i) => i).filter((i) => hit[i]);
const cache = new Map();
const ag = (d) => Sim.makeAgent(null, { deckCtx: d.dc, roles: (d.dc && d.dc.roles) || {} });
let s = 0, n = 0, base = 0, dd = 0;
const per = {};
const t0 = Date.now();
for (let k = 0; k < +nS; k++) {
  const rng = seeded(+s0 + k);
  Math.random = rng;
  const ia = idx[Math.floor(rng() * idx.length)];
  const ib = Math.floor(rng() * plain.length);
  const sw = rng() < 0.5;
  const st = rng();
  const run = (dA) => {
    const r2 = seeded(Math.floor(st * 1e9));
    Math.random = r2;
    const a = ag(dA), b = ag(plain[ib]);
    const r = Sim.playGame(sw ? [plain[ib].names, dA.names] : [dA.names, plain[ib].names], sw ? [b, a] : [a, b], { rng: r2, lookup, cardCache: cache, maxTurn: 25 });
    const me = sw ? 1 : 0;
    return r.win === -1 ? 0.5 : r.win === me ? 1 : 0;
  };
  const x = run(taught[ia]), y = run(plain[ia]);
  s += x;
  dd += (x - y) * (x - y);
  base += y;
  const pk = plain[ia].name;
  per[pk] = per[pk] || [0, 0, 0];
  per[pk][0] += x; per[pk][1] += y; per[pk][2]++;
  n++;
}
const w = s / n, b = base / n, se = Math.sqrt((w * (1 - w)) / n);
const dse = Math.sqrt(Math.max(0, dd / n - (w - b) ** 2) / n);
console.log(`まとめあり ${(w * 100).toFixed(1)}%・なし ${(b * 100).toFixed(1)}%・差 ${((w - b) * 100).toFixed(1)}（±${(dse * 196).toFixed(1)}）（同じ配り・同じ相手。±${(se * 196).toFixed(1)}・${n}戦・${Math.round((Date.now() - t0) / 1000)}秒）`);
if (process.env.PER) Object.entries(per).forEach(([k, v]) => console.log(`  ${k}（${hit[plain.findIndex((d) => d.name === k)].arch}）：あり ${(v[0] / v[2] * 100).toFixed(0)}%・なし ${(v[1] / v[2] * 100).toFixed(0)}%（${v[2]}戦）`));
