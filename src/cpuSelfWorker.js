// 自己対戦で鍛えるCPU（担当 cpurl。持ち主だけ。2026-12-22〜）の学習を、画面とは別の Web Worker で回す。
// 1周：①CPU同士の自己対戦（cpuSim.js の簡単な対戦）で局面と勝ち負けを集める ②形勢の判断（cpuValue.js）を学ぶ
//       ③「先読み＋形勢の判断」と「今のCPU（先読みを最後まで打つ）」を同じ配りで席を入れかえて戦わせ、勝率を測る
// 1試合ごとに game { phase, game, total, a, b, w, l, last } も送る（「自己対戦中」の表示。selfNow.js）
// 受ける：start { decks, cards, model, value, games, evalGames } / stop。送る：progress { round, pos, acc, mse, win, n, value } / done { why }
import "./workerShim.js";
import { prepDecks } from "./cpuTrain.js";
import * as Sim from "./cpuSim.js";
import { makeLookAgent } from "./cpuLook.js";
import { newValue, cleanValue, selfPlaySamples, trainValue, valueScore } from "./cpuValue.js";

let stop = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mul = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
self.onmessage = async (e) => {
  const m = e.data || {};
  if (m.type === "stop") stop = true;
  if (m.type !== "start") return;
  stop = false;
  const map = new Map(Object.entries(m.cards || {}));
  const lookup = (n) => map.get(n) || null;
  const decks = prepDecks(m.decks || [], lookup);
  if (decks.length < 1) return self.postMessage({ type: "done", why: "nodeck" });
  const cardCache = new Map();
  const vm = cleanValue(m.value) || newValue(Date.now() & 0xffff);
  const buf = [];
  let seed = (Date.now() & 0x7fffffff) >>> 0;
  let wins = 0;
  let games = 0;
  const R0 = Math.random;
  let sentAt = 0;
  const say = (x, must = false) => { const t = Date.now(); if (must || t - sentAt > 400) (sentAt = t), self.postMessage({ type: "game", ...x }); }; // 簡単な対戦は1秒に何十試合も進むので、間引いて知らせる
  let gN = 0;
  for (let round = 1; !stop; round++) {
    // ① 自己対戦
    for (let g = 0; g < (m.games || 150) && !stop; g++) {
      const rng = mul(seed++);
      Math.random = rng;
      const [dA, dB] = [decks[Math.floor(rng() * decks.length)], decks[Math.floor(rng() * decks.length)]];
      const ag = [dA, dB].map((d) => Sim.makeAgent(m.model || null, { deckCtx: d.dc, roles: (d.dc && d.dc.roles) || {}, explore: 0.3 }));
      const G = Sim.newGame([dA.names, dB.names], ag, { rng, lookup, cardCache });
      selfPlaySamples(G, Sim, { keep: 0.6, rng }).forEach((x) => buf.push(x));
      gN++;
      say({ phase: `${round}周目：自己対戦で局面を集めています`, game: gN, total: 0, a: dA.name, b: dB.name, last: G.winner == null ? "引き分け" : `${(G.winner ? dB : dA).name}の勝ち` });
      if (g % 20 === 19) await sleep(0);
    }
    Math.random = R0;
    while (buf.length > 60000) buf.shift();
    // ② 学ぶ（最後の1割で当たり具合を測る）
    const cut = Math.floor(buf.length * 0.9);
    say({ phase: `${round}周目：集めた局面から学んでいます`, game: gN }, true);
    trainValue(vm, buf.slice(0, cut), { epochs: 2, lr: 0.02 });
    const sc = valueScore(vm, buf.slice(cut));
    await sleep(0);
    // ③ 今のCPUと戦わせる（同じ配りで席を入れかえる）
    for (let g = 0; g < (m.evalGames || 10) && !stop; g++) {
      const s = seed++;
      for (const side of [0, 1]) {
        const rng = mul(s);
        Math.random = rng;
        const [dA, dB] = [decks[Math.floor(rng() * decks.length)], decks[Math.floor(rng() * decks.length)]];
        const opt = (d) => ({ deckCtx: d.dc, roles: (d.dc && d.dc.roles) || {} });
        const mine = makeLookAgent(m.model || null, opt(side ? dB : dA), { n: 24, value: vm, depth: 2, seed: s }); // 同じくらいの考える時間（形勢の判断で止めるぶん多く読む）
        const cur = makeLookAgent(m.model || null, opt(side ? dA : dB), { n: 8, seed: s + 1 });
        const ag = side ? [cur, mine] : [mine, cur];
        const r = Sim.playGame([dA.names, dB.names], ag, { rng, lookup, cardCache });
        games++;
        if (r.win === side) wins++;
        else if (r.win === -1) wins += 0.5;
        gN++;
        say({ phase: `${round}周目：鍛えたCPUと今のCPUを戦わせています`, game: gN, a: `鍛えたCPU（${(side ? dB : dA).name}）`, b: `今のCPU（${(side ? dA : dB).name}）`, w: wins, l: games - wins, wl: "鍛えたCPUの成績", last: r.win === side ? "鍛えたCPUの勝ち" : r.win === -1 ? "引き分け" : "今のCPUの勝ち" }, true);
        await sleep(0);
      }
    }
    Math.random = R0;
    self.postMessage({ type: "progress", round, pos: buf.length, acc: sc.acc, mse: sc.mse, win: games ? wins / games : 0, n: games, value: vm });
  }
  self.postMessage({ type: "done", why: "stop" });
};
