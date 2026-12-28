// アプリの自己対戦（src/cpuSelfBg.js の startSelf をそのまま）が、どのデッキを選ぶかを数える（12-28）
//   node tools/selfplay/deck-share.mjs [--games 8000] [--own 29（本人のデッキの数。中身は作り物）] [--env 0（環境デッキの一覧がまだない端末）] [--seed 1]
//   --real 分：作り物でなく、画面なしの本物の対戦を打って数える（打ち直しは打たない。--jobs で同時に）
import fs from "node:fs";
import { registerHooks } from "node:module";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const opt = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const N = +opt("games", 8000), OWN = +opt("own", 29), REAL = +opt("real", 0), JOBS = +opt("jobs", 1), SEED = +opt("seed", 1), ROOT = new URL("../../", import.meta.url);
export const show = (L) => {
  const pc = (n, d) => `${d ? ((100 * n) / d).toFixed(1) : "-"}%`, own = (n) => /^あなたの/.test(n) || /^自作/.test(n), by = {}, foe = {};
  const kind = (l) => { const c = [0, 0, 0]; l.forEach((g) => c[[g.a, g.b].filter(own).length]++); return `環境どうし ${pc(c[0], l.length)}・本人 対 環境 ${pc(c[1], l.length)}・本人どうし ${pc(c[2], l.length)}（${l.length}試合）`; };
  L.forEach((g) => [g.a, g.b].forEach((n) => (own(n) ? (foe["本人のデッキ"] = (foe["本人のデッキ"] || 0) + 1) : (by[n] = (by[n] || 0) + 1))));
  console.log(`全部：${kind(L)}\n 振り返りの対戦：${kind(L.filter((g) => !g.jo))}\n 定石の対戦：${kind(L.filter((g) => g.jo))}`);
  console.log(` 席の数：本人のデッキ ${pc(foe["本人のデッキ"] || 0, L.length * 2)}、${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([n, k]) => `${n} ${pc(k, L.length * 2)}`).join("、")}`);
};
if (REAL && JOBS > 1) { // 同時に打って、あとで足す
  const all = [];
  await Promise.all(Array.from({ length: JOBS }, (_, i) => new Promise((ok) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), "--real", String(REAL), "--own", String(OWN), "--seed", String(SEED + i * 1000), "--raw", "1", "--env", opt("env", "1")], { stdio: ["ignore", "pipe", "inherit"] });
    let s = ""; p.stdout.on("data", (d) => (s += d)); p.on("exit", () => { s.split("\n").filter((l) => l.startsWith("G ")).forEach((l) => all.push(JSON.parse(l.slice(2)))); ok(); });
  })));
  show(all);
  const w = all.filter((g) => g.win).length;
  console.log(` 決着 ${w}/${all.length}`);
  process.exit(0);
}
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k], key: (i) => Object.keys(mem)[i], get length() { return Object.keys(mem).length; } };
globalThis.window = { dispatchEvent() {}, addEventListener() {}, removeEventListener() {} };
globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} };
const tier = JSON.parse(fs.readFileSync(new URL("public/tier-lists.json", ROOT), "utf8")), { buildTier } = await import(new URL("src/tierSamples.js", ROOT));
if (opt("env", "1") !== "0") mem.dmlog_tier_samples = JSON.stringify(buildTier(tier, null).value);
globalThis.fetch = async (u) => ({ ok: /tier-lists/.test(String(u)), status: 200, json: async () => tier, text: async () => "" });
const bench = JSON.parse(fs.readFileSync(new URL("tools/headless/bench-decks.json", ROOT), "utf8")).decks;
mem.deck_lists = JSON.stringify(Array.from({ length: OWN }, (_, i) => ({ id: "o" + i, name: `自作${i + 1}`, cards: bench[i % bench.length].cards })));
const { rng } = await import(new URL("src/headless/rng.js", ROOT)), R = rng(SEED), L = [];
Math.random = R;
const { newPair } = await import("../headless/match.mjs"); // .jsx を読む形もここで入る
const P = REAL ? await newPair("s", { look: false }) : null, end = Date.now() + REAL * 60000;
// 1試合。cpuSelfBg.js の simGame と入れかえる
globalThis.__share = async (a, b, o) => {
  if (o.sc) return { win: null, why: "数えるだけ" }; // 打ち直し
  if (REAL ? Date.now() > end : L.length >= N) return (stop(), null);
  const st = (k) => ({ dmlog_cpu_flags: o["flags" + k] || {} });
  const r = P ? await P.play({ seed: o.seed, first: R() < 0.5 ? "a" : "b", a: { ...a, rec: o.rec, storage: st("A"), fixes: o.fixesA, jo: o.joA }, b: { ...b, rec: o.rec, storage: st("B"), fixes: o.fixesB, jo: o.joB } }) : { win: R() < 0.5 ? "a" : "b", first: "a" };
  L.push({ a: a.name, b: b.name, jo: !!(o.joA || o.joB), win: r.win });
  if (o.onEnd) o.onEnd(P ? P.S.a.w : { __dmlogRv: [] }, P ? P.S.b.w : { __dmlogRv: [] }, r);
  if (L.length % 200 === 0) await new Promise((x) => setTimeout(x, 0));
  return r;
};
// 自己対戦の側から読む物のうち、試合の係と、画面の部品（.jsx。ここでは使わない）は空の物にする
const FAKE = { "selfSim.js": "export const simOk = () => true, dropSim = () => {}, simGame = (...a) => globalThis.__share(...a);", "cards.jsx": "const f = () => null; export { f as findCard, f as cardsNow, f as loadCards, f as loadCardText };" };
registerHooks({ load: (u, c, n) => { const k = Object.keys(FAKE).find((x) => u.endsWith("/src/" + x)); return k ? { format: "module", shortCircuit: true, source: FAKE[k] } : n(u, c); } });
const bg = await import(new URL("src/cpuSelfBg.js", ROOT)), stop = () => bg.stopSelf();
await bg.startSelf();
if (opt("raw")) L.forEach((g) => console.log("G " + JSON.stringify(g))); else show(L);
process.exit(0);
