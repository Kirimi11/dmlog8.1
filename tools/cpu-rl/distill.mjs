// CPUのAIの学び直し（担当 cpurl）：先読みが選んだ手をまねて、AIのモデル（マナ・使うカードの重み）を学び直す（方策の改善。AlphaZero の考え方を小さくしたもの）。
//   ① 集める：node tools/cpu-rl/distill.mjs gen [戦数=2000] [出力=/tmp/distill.jsonl] [seed の始め=300000]
//      先読みのCPUとふつうのCPUを対戦させ、先読みした判断ごとに { 候補の特徴, ふつうの点, 試し打ちの勝率 } を残す（環境変数 N・J・MODEL）
//   ② 学ぶ：node tools/cpu-rl/distill.mjs fit [入力=/tmp/distill.jsonl] [出力=/tmp/model-distill.json]
//      候補の点（ふつうの点＋AIの点）の softmax が、試し打ちの勝率の高い候補に寄るように重みを動かす（元の重みから離れすぎないように）
// 勝率は eval.mjs（先読みなし）・look-eval.mjs（先読みあり）で、MODEL=出力 にして測る。
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const env = process.env;
if (isMainThread) {
  const [mode = "gen", ...rest] = process.argv.slice(2);
  if (mode === "gen") {
    const [nS = "2000", out = "/tmp/distill.jsonl", s0 = "300000"] = rest;
    const J = +(env.J || 4);
    const seeds = Array.from({ length: +nS }, (_, i) => +s0 + i);
    const t0 = Date.now();
    const parts = Array.from({ length: J }, (_, j) => seeds.filter((_, i) => i % J === j));
    const res = await Promise.all(parts.map((sd) => new Promise((ok, ng) => {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { seeds: sd, out: out + "." + sd[0] } });
      w.on("message", ok);
      w.on("error", ng);
    })));
    const lines = res.flatMap((r) => readFileSync(r.file, "utf8").split("\n").filter(Boolean));
    writeFileSync(out, lines.join("\n") + "\n");
    console.log(`集めた判断 ${lines.length}件（${seeds.length}戦・${Math.round((Date.now() - t0) / 1000)}秒）→ ${out}`);
  } else {
    const [inp = "/tmp/distill.jsonl", out = "/tmp/model-distill.json"] = rest;
    const { RL } = await import("./common.mjs");
    const base = RL.cleanModel(JSON.parse(readFileSync(env.MODEL || "public/cpu-model.json", "utf8")));
    const recs = readFileSync(inp, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
    const kinds = ["charge", "use"];
    const tau = +(env.TAU || 0.06);
    const lam = +(env.LAM || 0.002);
    const lr = +(env.LR || 0.05);
    const epochs = +(env.EP || 30);
    const w = JSON.parse(JSON.stringify(base.w));
    const w0 = JSON.parse(JSON.stringify(base.w));
    const dot = (a, f) => f.reduce((s, x, i) => s + x * (a[i] || 0), 0);
    const sm = (z) => { const m = Math.max(...z); const e = z.map((x) => Math.exp(x - m)); const s = e.reduce((a, b) => a + b, 0); return e.map((x) => x / s); };
    // 学ぶ分・確かめる分（1割）
    const val = recs.filter((_, i) => i % 10 === 0);
    const tr = recs.filter((_, i) => i % 10 !== 0);
    const score = (set) => {
      let hit = 0, tot = 0, gain = 0;
      set.forEach((r) => {
        const T = RL.TEMP[r.k] || 1.5;
        const z = r.f.map((f, j) => (r.s[j] + RL.RL_CAP[r.k] * Math.tanh(dot(w[r.k], f))) / T);
        const pick = z.indexOf(Math.max(...z));
        const best = Math.max(...r.r);
        if (r.r[pick] === best) hit++;
        gain += r.r[pick];
        tot++;
      });
      return { acc: hit / Math.max(1, tot), avg: gain / Math.max(1, tot) };
    };
    const show = (t) => { const a = score(val); console.log(`${t}：確かめる分で、試し打ちのいちばんと同じ手 ${(a.acc * 100).toFixed(1)}%・選んだ手の試し打ちの勝率 ${(a.avg * 100).toFixed(1)}%`); };
    show("学び直す前");
    for (let ep = 0; ep < epochs; ep++) {
      // 順番を混ぜる
      for (let i = tr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [tr[i], tr[j]] = [tr[j], tr[i]]; }
      tr.forEach((r) => {
        const T = RL.TEMP[r.k] || 1.5;
        const cap = RL.RL_CAP[r.k];
        const th = r.f.map((f) => Math.tanh(dot(w[r.k], f)));
        const p = sm(r.f.map((f, j) => (r.s[j] + cap * th[j]) / T));
        const q = sm(r.r.map((x) => x / tau));
        const g = new Array(w[r.k].length).fill(0);
        r.f.forEach((f, j) => {
          const c = ((p[j] - q[j]) * cap * (1 - th[j] * th[j])) / T;
          if (c) f.forEach((x, i) => (g[i] += c * x));
        });
        w[r.k] = w[r.k].map((x, i) => Math.max(-20, Math.min(20, x - lr * (g[i] + lam * (x - w0[r.k][i])))));
      });
      if (ep % 10 === 9) show(`${ep + 1}回目`);
    }
    const m = { ...base, w: { ...base.w, ...Object.fromEntries(kinds.map((k) => [k, w[k].map((x) => Math.round(x * 1000) / 1000)])) } };
    writeFileSync(out, JSON.stringify(m));
    console.log("保存：", out);
  }
} else {
  const { RL, Train, lookup, DECKS, seeded } = await import("./common.mjs");
  const Sim = await import(new URL("../../src/cpuSim.js", import.meta.url).href);
  const L = await import(new URL("../../src/cpuLook.js", import.meta.url).href);
  const model = RL.cleanModel(JSON.parse(readFileSync(env.MODEL || "public/cpu-model.json", "utf8")));
  const decks = Train.prepDecks(DECKS, lookup);
  const cardCache = new Map();
  writeFileSync(workerData.out, "");
  for (const sd of workerData.seeds) {
    const rng = seeded(sd);
    Math.random = rng;
    const dA = decks[Math.floor(rng() * decks.length)];
    const dB = decks[Math.floor(rng() * decks.length)];
    const rec = [];
    const a = L.makeLookAgent(model, { deckCtx: dA.dc, roles: (dA.dc && dA.dc.roles) || {} }, { n: +(env.N || 8), seed: sd, rec });
    // 相手：ふつうのCPU（半分）か、AIつき（偏らないように）
    const b = Sim.makeAgent(rng() < 0.5 ? null : model, { deckCtx: dB.dc, roles: (dB.dc && dB.dc.roles) || {} });
    const sw = rng() < 0.5;
    Sim.playGame(sw ? [dB.names, dA.names] : [dA.names, dB.names], sw ? [b, a] : [a, b], { rng, lookup, cardCache, maxTurn: 25 });
    if (rec.length) appendFileSync(workerData.out, rec.map((x) => JSON.stringify({ k: x.k, f: x.f.map((v) => v.map((y) => Math.round(y * 1000) / 1000)), s: x.s.map((y) => Math.round(y * 100) / 100), r: x.r })).join("\n") + "\n");
  }
  parentPort.postMessage({ file: workerData.out });
}
