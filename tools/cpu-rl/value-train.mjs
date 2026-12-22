// 形勢の判断（src/cpuValue.js）を自己対戦で鍛える（Node）：node tools/cpu-rl/value-train.mjs [対戦数=4000] [seed=900000]
// 環境変数：H（隠れ層の大きさ。大きいネット）・DECKS=名前,名前（このデッキどうしだけ：苦手な組み合わせを重点に）・OUT（重みの保存先。既定 public/cpu-value.json）・BASE（続きから鍛える重み）・EP（学ぶ回数）・LOOK=1（先読み＋今の形勢の判断どうしで自己対戦：2周目から）・N・DEPTH・J（並べる数）
// 1周目はふつうのCPU（AIの重みつき）どうしの自己対戦。各ターンの終わりの局面に最後の勝ち負けをつけて学ぶ。最後の1割で当たり具合を測る。
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const env = process.env;
if (isMainThread) {
  const [nS = "4000", s0 = "900000"] = process.argv.slice(2);
  const J = +(env.J || 4);
  const seeds = Array.from({ length: +nS }, (_, i) => +s0 + i);
  const t0 = Date.now();
  const parts = Array.from({ length: J }, (_, j) => seeds.filter((_, i) => i % J === j));
  const res = await Promise.all(parts.map((sd) => new Promise((ok, ng) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { seeds: sd } });
    w.on("message", ok);
    w.on("error", ng);
  })));
  const all = res.flat();
  const V = await import(new URL("../../src/cpuValue.js", import.meta.url).href);
  const cut = Math.floor(all.length * 0.9);
  const tr = all.slice(0, cut);
  const te = all.slice(cut);
  const m = env.BASE && existsSync(env.BASE) ? V.cleanValue(JSON.parse(readFileSync(env.BASE, "utf8"))) : V.newValue(7, +(env.H || V.VH));
  const before = V.valueScore(m, te);
  let s = 12345;
  const rng = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let e = 0; e < +(env.EP || 8); e++) V.trainValue(m, tr, { epochs: 1, lr: e < 4 ? 0.03 : 0.01, rng });
  const after = V.valueScore(m, te);
  const out = env.OUT || "public/cpu-value.json";
  writeFileSync(out, JSON.stringify({ ...m, w1: m.w1.map((r) => r.map((x) => +x.toFixed(5))), w2: m.w2.map((x) => +x.toFixed(5)), b1: m.b1.map((x) => +x.toFixed(5)), b2: +m.b2.toFixed(5) }));
  console.log(`局面 ${all.length}（学ぶ ${tr.length}・確かめ ${te.length}）・${Math.round((Date.now() - t0) / 1000)}秒`);
  console.log(`勝つ側を当てた割合 ${(before.acc * 100).toFixed(1)}% → ${(after.acc * 100).toFixed(1)}%・誤差 ${before.mse.toFixed(3)} → ${after.mse.toFixed(3)} → ${out}`);
} else {
  const { RL, Train, lookup, DECKS, seeded } = await import("./common.mjs");
  const Sim = await import(new URL("../../src/cpuSim.js", import.meta.url).href);
  const V = await import(new URL("../../src/cpuValue.js", import.meta.url).href);
  const L = await import(new URL("../../src/cpuLook.js", import.meta.url).href);
  const model = RL.cleanModel(JSON.parse(readFileSync("public/cpu-model.json", "utf8")));
  const vm = env.LOOK && env.BASE ? V.cleanValue(JSON.parse(readFileSync(env.BASE, "utf8"))) : null;
  const decks = Train.prepDecks(DECKS, lookup);
  const cardCache = new Map();
  const out = [];
  for (const sd of workerData.seeds) {
    const rng = seeded(sd);
    Math.random = rng;
    const pool = env.DECKS ? decks.filter((d) => env.DECKS.split(",").includes(d.name)) : decks;
    const dA = pool[Math.floor(rng() * pool.length)];
    const dB = env.DECKS ? decks[Math.floor(rng() * decks.length)] : pool[Math.floor(rng() * pool.length)];
    const ag = [dA, dB].map((d) => (vm ? L.makeLookAgent(model, { deckCtx: d.dc, roles: (d.dc && d.dc.roles) || {}, explore: 0.3 }, { n: +(env.N || 4), value: vm, depth: +(env.DEPTH || 1), seed: sd }) : Sim.makeAgent(model, { deckCtx: d.dc, roles: (d.dc && d.dc.roles) || {}, explore: 0.3 })));
    const G = Sim.newGame([dA.names, dB.names], ag, { rng, lookup, cardCache });
    V.selfPlaySamples(G, Sim, { keep: 0.6, rng }).forEach((x) => out.push(x));
  }
  parentPort.postMessage(out);
}
