// CPUの先読み（src/cpuLook.js）の勝率を測る（Node）：node tools/cpu-rl/look-eval.mjs [戦数=400] [seed の始め=700000]
// 環境変数：N（候補ごとの打ってみる回数）・K（候補の数）・KINDS（charge,use,atk,blk）・MODEL（AIの重み。"none" で重みなし）・
// OPP（相手：normal＝ふつうのCPU・ai＝AIつき）・PEEK=1（相手の見えないカードを見てよい：上限の確認用）・READ=1（手読み：src/cpuLook.js の dealHidden。READ_EPS で下げ方）・J（並べる数）
// 先読みするCPUとふつうのCPUを、eval.mjs と同じ配り（同じ seed）で対戦させる。
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const env = process.env;
if (isMainThread) {
  const [nS = "400", s0 = "700000"] = process.argv.slice(2);
  const J = +(env.J || 4);
  const seeds = Array.from({ length: +nS }, (_, i) => +s0 + i);
  const t0 = Date.now();
  const parts = Array.from({ length: J }, (_, j) => seeds.filter((_, i) => i % J === j));
  const res = await Promise.all(parts.map((sd) => new Promise((ok, ng) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { seeds: sd } });
    w.on("message", ok);
    w.on("error", ng);
  })));
  const s = res.reduce((a, r) => a + r.s, 0);
  const n = res.reduce((a, r) => a + r.n, 0);
  const st = res.reduce((a, r) => ({ dec: a.dec + r.st.dec, roll: a.roll + r.st.roll, changed: a.changed + r.st.changed, ms: a.ms + r.st.ms }), { dec: 0, roll: 0, changed: 0, ms: 0 });
  const w = s / n;
  const se = Math.sqrt((w * (1 - w)) / n);
  console.log(`先読み（N=${env.N || 8}・K=${env.K || 4}・${env.KINDS || "全部"}${env.PEEK ? "・見えるカードあり" : ""}${env.PEEKH ? "・相手の手札だけ見える" : ""}${env.READ ? `・手読み${env.READ_EPS ? "（" + env.READ_EPS + "）" : ""}` : ""}）とふつうのCPU：勝率 ${(w * 100).toFixed(1)}%（±${(se * 196).toFixed(1)}・${n}戦・${Math.round((Date.now() - t0) / 1000)}秒）`);
  console.log(`判断 ${st.dec}回（変えた ${st.changed}回）・打ってみた対戦 ${st.roll}回・1判断あたり ${(st.ms / Math.max(1, st.dec)).toFixed(1)}ミリ秒（1回 ${(st.ms / Math.max(1, st.roll)).toFixed(2)}ミリ秒）`);
} else {
  const { RL, Train, lookup, DECKS, seeded } = await import("./common.mjs");
  const Sim = await import(new URL("../../src/cpuSim.js", import.meta.url).href);
  const L = await import(new URL("../../src/cpuLook.js", import.meta.url).href);
  const BI = await import(new URL("../../src/build/buildIntent.js", import.meta.url).href);
  // VALUE=重みのファイル：先読みを数ターン先で止めて、自己対戦で鍛えた形勢の判断（cpuValue.js）で点をつける。DEPTH：止めるまでのターン数
  const VM = env.VALUE ? (await import(new URL("../../src/cpuValue.js", import.meta.url).href)).cleanValue(JSON.parse(readFileSync(env.VALUE, "utf8"))) : null;
  const mf = env.MODEL || "public/cpu-model.json";
  const model = mf === "none" ? null : RL.cleanModel(JSON.parse(readFileSync(mf, "utf8")));
  const oppM = env.OPP === "ai" ? model : null;
  const decks = Train.prepDecks(DECKS, lookup);
  const cardCache = new Map();
  const kinds = env.KINDS ? Object.fromEntries(env.KINDS.split(",").map((k) => [k, 1])) : undefined;
  // 相手のデッキをまったく読めていないとき（ためし）：相手の見えないカードを、ほかのデッキ（ランダム）から作る
  const sc = (n) => cardCache.get(n) || (cardCache.set(n, Sim.simCard(lookup(n))), cardCache.get(n));
  let fid = -1;
  const randPool = (b, rng) => {
    const d = decks[Math.floor(rng() * decks.length)];
    const n = b.hand.length + b.deck.length + b.shield.length;
    return Array.from({ length: n }, (_, i) => ({ id: fid--, c: sc(d.names[Math.floor(rng() * d.names.length)]) }));
  };
  // INTENT=1：先読みする側のデッキの理解に構築意図（src/build/buildIntent.js）を足す（配りが変わらないよう、対戦の前に全部読む）。KEEPW：温存カードをマナに置きにくくする強さ
  if (env.INTENT) {
    const mr = Math.random;
    for (const d of decks) {
      const q = {};
      d.names.forEach((n) => (q[n] = (q[n] || 0) + 1));
      let it = null;
      try {
        it = BI.deckIntent(Object.entries(q).map(([n, k]) => ({ n, q: k })), lookup);
      } catch {
        it = null;
      }
      if (it && env.KEEPW) it.keepW = +env.KEEPW;
      d.itd = d.dc ? { ...d.dc, intent: it } : null;
    }
    Math.random = mr;
  }
  let s = 0;
  const st = { dec: 0, roll: 0, changed: 0, ms: 0 };
  for (const sd of workerData.seeds) {
    const rng = seeded(sd);
    Math.random = rng;
    const dA = decks[Math.floor(rng() * decks.length)];
    const dB = decks[Math.floor(rng() * decks.length)];
    const dAc = env.INTENT && dA.itd ? dA.itd : dA.dc;
    const a = env.BASE ? Sim.makeAgent(model, { deckCtx: dAc, roles: (dAc && dAc.roles) || {} }) : L.makeLookAgent(model, { deckCtx: dAc, roles: (dAc && dAc.roles) || {} }, { n: +(env.N || 8), k: +(env.K || 4), ms: +(env.MS || 0), aim: !!env.AIM, value: VM, depth: env.DEPTH ? +env.DEPTH : undefined, lam: env.LAM ? +env.LAM : undefined, kinds, peek: !!env.PEEK, peekHand: !!env.PEEKH, read: env.READ ? { eps: env.READ_EPS != null ? +env.READ_EPS : undefined } : null, seed: sd, opool: env.OPOOL === "rand" ? randPool : undefined });
    const b = Sim.makeAgent(oppM, { deckCtx: dB.dc, roles: (dB.dc && dB.dc.roles) || {} });
    const sw = rng() < 0.5;
    const t0 = performance.now();
    const r = Sim.playGame(sw ? [dB.names, dA.names] : [dA.names, dB.names], sw ? [b, a] : [a, b], { rng, lookup, cardCache, maxTurn: 25 });
    const me = sw ? 1 : 0;
    s += r.win === -1 ? 0.5 : r.win === me ? 1 : 0;
    if (a.stats) {
      st.dec += a.stats.dec;
      st.roll += a.stats.roll;
      st.changed += a.stats.changed;
      st.ms += performance.now() - t0;
    }
  }
  parentPort.postMessage({ s, n: workerData.seeds.length, st });
}
