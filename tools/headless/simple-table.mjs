// くらべる用：同じデッキの総当たりを、簡単な練習の対戦（src/cpuSim.js）でやった時のデッキごとの勝率。本物の処理（bench.mjs --table）との差を見る
import fs from "node:fs";
const { Train, lookup, RL, Sim, seeded } = await import("../cpu-rl/common.mjs");
const L = await import("../../src/cpuLook.js");
const D = JSON.parse(fs.readFileSync(new URL("./bench-decks.json", import.meta.url))).decks.map((d) => ({ name: d.name, cards: d.cards.map((c) => [c.n, c.q]) }));
const decks = Train.prepDecks(D, lookup), model = RL.cleanModel(JSON.parse(fs.readFileSync("public/cpu-model.json", "utf8")));
const G = +(process.argv[2] || 10), by = {}, cache = new Map();
const mk = (d) => L.makeLookAgent(model, { deckCtx: d.dc, roles: (d.dc && d.dc.roles) || {} }, { n: 16 });
for (let i = 0; i < decks.length; i++) for (let j = i + 1; j < decks.length; j++) for (let g = 0; g < G; g++) {
  const rng = seeded(i * 7919 + j * 104729 + g); Math.random = rng;
  const o = g % 2 ? [decks[j], decks[i]] : [decks[i], decks[j]];
  const r = Sim.playGame([o[0].names, o[1].names], [mk(o[0]), mk(o[1])], { rng, lookup, cardCache: cache, maxTurn: 25 });
  o.forEach((d, k) => { const b = (by[d.name] = by[d.name] || [0, 0]); b[0] += r.win === -1 ? 0.5 : r.win === k ? 1 : 0; b[1]++; });
}
Object.entries(by).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1]).forEach(([k, [w, n]]) => console.log(`${k} ${((w / n) * 100).toFixed(1)}%（${n}）`));
