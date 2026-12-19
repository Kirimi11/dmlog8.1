// CPUのAIの自己対戦の学習（Node）：node tools/cpu-rl/train.mjs [回数=200] [出力=public/cpu-model.json] [--from 前のモデル]
// 簡単な対戦（src/cpuSim.js）で、ふつうのCPU・前の自分と対戦して重みを学び、public/cpu-model.json に書く（アプリに入れる最初の重み）。
// 学習の前後で、決まった配り（学習に使わない seed）でふつうのCPUとの勝率を測り、モデルの ev に残す。
import { writeFileSync, readFileSync } from "node:fs";
import { RL, Train, lookup, DECKS, seeded, useSeed } from "./common.mjs";

const args = process.argv.slice(2);
const iters = +(args.find((a) => /^\d+$/.test(a)) || 200);
const out = args.find((a) => /\.json$/.test(a) && !a.startsWith("--")) || "public/cpu-model.json";
const fromI = args.indexOf("--from");
const decks = Train.prepDecks(DECKS, lookup);
const cardCache = new Map();
const setRandom = (r) => (Math.random = r);
const EVAL_SEEDS = Array.from({ length: +(process.env.EVAL || 2000) }, (_, i) => 900000 + i);
const evalOf = (m) => Train.winRate(m, null, decks, EVAL_SEEDS, { seeded, setRandom, lookup, cardCache });

const SEED = +(process.env.SEED || 12345);
const rnd = seeded(SEED);
let model = fromI >= 0 ? RL.cleanModel(JSON.parse(readFileSync(args[fromI + 1], "utf8"))) : RL.emptyModel();
const t0 = Date.now();
const before = evalOf(model);
console.log(`学習前：ふつうのCPUとの勝率 ${(before * 100).toFixed(1)}%（${EVAL_SEEDS.length}戦）`);
// 相手の候補：ふつうのCPU（いつも6割）と、始めのモデル・学習中に保存した自分
const st = { model, pool: fromI >= 0 ? [RL.cleanModel(model)] : [], seed: (SEED * 7 + 777) >>> 0, iter: 0 };
const opt = { decks, seeded, setRandom, lookup, cardCache, gauss: Train.gaussOf(rnd), rnd, sigma: +(process.env.SIGMA || 0.3), pop: +(process.env.POP || 8), games: +(process.env.GAMES || 16), lr: +(process.env.LR || 0.5) };
let best = { m: model, w: before };
for (let i = 1; i <= iters; i++) {
  if (process.env.ALG === "rf") Train.rfStep(st, { ...opt, batch: +(process.env.BATCH || 64), lr: +(process.env.LR || 0.05), explore: +(process.env.TAU || 1) });
  else Train.esStep(st, opt);
  if (i % 20 === 0) {
    st.pool = [...st.pool, RL.cleanModel(st.model)].slice(-6); // 前の自分を相手の候補に
    if (process.env.CKPT) writeFileSync(process.env.CKPT, JSON.stringify(st.model)); // 途中の保存（長い学習を止めても使えるように）
    const w = Train.winRate(st.model, null, decks, EVAL_SEEDS.slice(0, 400).map((x) => x + 50000), { seeded, setRandom, lookup, cardCache });
    console.log(`${i}回目：学習中の勝率（確認用400戦）${(w * 100).toFixed(1)}%  ${Math.round((Date.now() - t0) / 1000)}秒`);
    if (w >= best.w2 || best.w2 == null) best = { m: RL.cleanModel(st.model), w2: w };
  }
}
const fin = best.m;
const after = evalOf(fin);
const ev = { before: Math.round(before * 1000) / 10, after: Math.round(after * 1000) / 10, n: EVAL_SEEDS.length, decks: decks.length, iters, games: fin.sim, sec: Math.round((Date.now() - t0) / 1000) };
console.log(`学習後：ふつうのCPUとの勝率 ${ev.after}%（学習前 ${ev.before}%、${ev.n}戦）・練習の対戦 ${fin.sim}回・${ev.sec}秒`);
const d = new Date();
const ver = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${fin.sim}`;
const ship = { ...fin, ver, games: fin.sim, real: 0, hist: [], at: Date.now(), ev, w: Object.fromEntries(Object.entries(fin.w).map(([k, a]) => [k, a.map((x) => Math.round(x * 1000) / 1000)])) };
writeFileSync(out, JSON.stringify(ship));
console.log("保存：", out);
