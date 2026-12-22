// 自己対戦で鍛えるCPU（担当 cpurl。2026-12-22）：node tools/cpu-value-test.mjs
// 形勢の判断（小さなニューラルネット）・自己対戦の局面と勝ち負け・学ぶと当たる・先読みで使う・持ち主だけの開き方
import "./cpu-rl/common.mjs";
const { lookup, DECKS, Train, seeded } = await import("./cpu-rl/common.mjs");
const V = await import(new URL("../src/cpuValue.js", import.meta.url).href);
const Sim = await import(new URL("../src/cpuSim.js", import.meta.url).href);
const L = await import(new URL("../src/cpuLook.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => {
  console.log((c ? "OK  " : "NG  ") + m);
  if (!c) fail++;
};
const decks = Train.prepDecks(DECKS.slice(0, 6), lookup);
const cardCache = new Map();
const samples = [];
for (let s = 1; s <= 60; s++) {
  const rng = seeded(s);
  Math.random = rng;
  const ag = [0, 1].map(() => Sim.makeAgent(null, {}));
  const G = Sim.newGame([decks[s % decks.length].names, decks[(s * 7) % decks.length].names], ag, { rng, lookup, cardCache });
  V.selfPlaySamples(G, Sim, { rng }).forEach((x) => samples.push(x));
}
ok(samples.length > 300 && samples.every((x) => x.f.length === V.VF && [-1, 0, 1].includes(x.y)), `自己対戦の局面に勝ち負けをつける（${samples.length}局面・特徴${V.VF}）`);
const m = V.newValue(3);
const b = V.valueScore(m, samples);
V.trainValue(m, samples, { epochs: 8, lr: 0.03 });
const a = V.valueScore(m, samples);
ok(a.mse < b.mse && a.acc > 0.6, `学ぶと当たる（誤差 ${b.mse.toFixed(3)}→${a.mse.toFixed(3)}・勝つ側 ${(a.acc * 100).toFixed(1)}%）`);
ok(V.cleanValue(JSON.parse(JSON.stringify(m))) && !V.cleanValue({ w1: [[1]] }), "重みの読み込みは形が合うものだけ");
// 先読みで使う：数ターン先で止めて点をつける
const rng = seeded(99);
Math.random = rng;
const G = Sim.newGame([decks[0].names, decks[1].names], [Sim.makeAgent(null, {}), Sim.makeAgent(null, {})], { rng, lookup, cardCache });
for (let i = 0; i < 6; i++) (Sim.playTurn(G, 0), G.T++);
const me = (G.first + G.T) % 2;
const P = G.P[me];
const cands = [0, 1].map((i) => (H) => { const A = H.agents[me]; return 2; });
const r = L.evalCands(G, me, cands, { n: 4, value: m, depth: 1, seed: 5 });
ok(r.rate.length === 2 && r.rate.every((x) => x >= 0 && x <= 1), `先読みは形勢の判断で点をつける（${r.rate.map((x) => x.toFixed(2)).join("・")}）`);
// 持ち主だけの開き方：別のパスワード・実験機能の券が要る
process.env.UNLOCK_SECRET = "t";
const U = await import(new URL("../api/unlock.js", import.meta.url).href);
ok(U.derivePass("train") !== U.derivePass("build") && /^[A-Z]+-[A-Z]+-[A-Z]+-\d\d$/i.test(U.derivePass("train")), "自己対戦で鍛えるCPUのパスワードはCPUと構築するとは別");
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
