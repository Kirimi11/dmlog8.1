// TopTier の考え方（src/cpuTopTier.js）を入れた CPU と、入れない CPU を対戦させて勝率を測る（Node）。
// node tools/cpu-rl/tt-eval.mjs [戦数=2000] [seed の始め=700000]　環境変数 ONLY=drawFirst,tempoRace（その考え方だけ入れる）
// どちらも「ゲームの考え方」（cpuPrinciples.js の初めの強さ）を使う。違いは TopTier の考え方の強さだけ（入れない側は 0）。
import { Sim, Train, lookup, DECKS, seeded } from "./common.mjs";
const P = await import(new URL("../../src/cpuPrinciples.js", import.meta.url).href);
const TT = ["drawFirst", "tempoRace", "passLose", "shieldCost"];
const [nS = "2000", s0 = "700000"] = process.argv.slice(2);
const only = process.env.ONLY ? process.env.ONLY.split(",") : TT;
const base = Object.fromEntries(P.PRINC.map((p) => [p.k, p.w0]));
const withTT = { w: { ...base }, otype: "" };
TT.forEach((k) => !only.includes(k) && (withTT.w[k] = 0));
const without = { w: { ...base, ...Object.fromEntries(TT.map((k) => [k, 0])) }, otype: "" };
const decks = Train.prepDecks(DECKS, lookup);
const cache = new Map();
const agent = (d, princ) => Sim.makeAgent(null, { deckCtx: d.dc, roles: (d.dc && d.dc.roles) || {}, princ });
let s = 0, n = 0, f = 0, fs = 0;
const t0 = Date.now();
for (let i = 0; i < +nS; i++) {
  const rng = seeded(+s0 + i);
  Math.random = rng;
  const dA = decks[Math.floor(rng() * decks.length)];
  const dB = decks[Math.floor(rng() * decks.length)];
  const sw = rng() < 0.5;
  const a = agent(dA, withTT), b = agent(dB, without);
  const r = Sim.playGame(sw ? [dB.names, dA.names] : [dA.names, dB.names], sw ? [b, a] : [a, b], { rng, lookup, cardCache: cache, maxTurn: 25 });
  const me = sw ? 1 : 0;
  const R = r.win === -1 ? 0.5 : r.win === me ? 1 : 0;
  s += R; n++;
  if (r.first === me) { f++; fs += R; }
}
const w = s / n, se = Math.sqrt((w * (1 - w)) / n);
console.log(`TopTier の考え方（${only.join("・")}）あり vs なし：勝率 ${(w * 100).toFixed(1)}%（±${(se * 196).toFixed(1)}・${n}戦・先攻 ${(fs / Math.max(1, f) * 100).toFixed(1)}%／後攻 ${((s - fs) / Math.max(1, n - f) * 100).toFixed(1)}%・${Math.round((Date.now() - t0) / 1000)}秒）`);
