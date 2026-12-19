// CPUのAIの勝率を測る（Node）：node tools/cpu-rl/eval.mjs [モデル=public/cpu-model.json] [戦数=4000] [seed の始め=700000]
// 決まった配り（seed）で、AI（モデル）とふつうのCPU（AIなし）を対戦させる。デッキは tools/cpu-rl/decks.json からランダム、先攻後攻もランダム。
import { readFileSync } from "node:fs";
import { RL, Train, lookup, DECKS, seeded } from "./common.mjs";
const [file = "public/cpu-model.json", nS = "4000", s0 = "700000"] = process.argv.slice(2);
const m = RL.cleanModel(JSON.parse(readFileSync(file, "utf8")));
const decks = Train.prepDecks(DECKS, lookup);
const seeds = Array.from({ length: +nS }, (_, i) => +s0 + i);
const opt = { seeded, setRandom: (r) => (Math.random = r), lookup, cardCache: new Map() };
const t0 = Date.now();
const w = Train.winRate(m, null, decks, seeds, opt);
const se = Math.sqrt((w * (1 - w)) / seeds.length);
const only = (k) => { const x = RL.cleanModel(RL.emptyModel()); x.w[k] = m.w[k]; return x; };
const parts = process.env.PARTS ? RL.KINDS.map((k) => `${k} ${(Train.winRate(only(k), null, decks, seeds.slice(0, 2000), opt) * 100).toFixed(1)}%`).join("・") : "";
console.log(`AI（${file}）とふつうのCPU：勝率 ${(w * 100).toFixed(1)}%（±${(se * 196).toFixed(1)}・${seeds.length}戦・${Math.round((Date.now() - t0) / 1000)}秒）${parts ? "\n種類ごと（2000戦）：" + parts : ""}`);
