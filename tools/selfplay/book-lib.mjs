// ループの盤面を作る練習（アプリを閉じている間の自己対戦。run.mjs から）。考え方は src/cpuBookLearn.js、1戦は book-one.mjs
import fs from "node:fs";
import path from "node:path";
import { pool, ROOT, tier } from "./joseki-lib.mjs";
import { nextPractice, notePractice, flagOf, asLoops } from "../../src/cpuBookLearn.js";
import { rng } from "../../src/headless/rng.js";
export const bookList = () => JSON.parse(fs.readFileSync(path.join(ROOT, "public/cpu-loops.json"), "utf8"));
export const loopDecks = () => JSON.parse(fs.readFileSync(path.join(ROOT, "public/cpu-loop-decks.json"), "utf8"));
export async function learnBook({ st, decks, loops = [...asLoops(decks, bookList(), "env"), ...loopDecks()] /* 部品が全部ある環境デッキも */, end, jobs = 4, flags = {}, say = () => {} }) {
  const T0 = tier(), q = [], open = new Map(), n0 = st.n;
  const next = () => {
    if (q.length) return q.shift();
    if (Date.now() > end - 20000) return null; // 始めた1回は、全部の集め方を打ち終える
    const seed = 300000 + (st.seed = (st.seed || 0) + 1), r = rng(seed), busy = new Set([...open.values()].map((x) => x.p.id)), p = nextPractice(st, loops.filter((d) => !busy.has(d.id)), decks, r);
    if (!p) return null;
    const me = seed % 2 ? "a" : "b", first = r() < 0.5 ? "a" : "b", foe = p.foe, D = { name: p.deck.name, cards: p.deck.cards };
    open.set(seed, { p, res: {}, left: p.arms.length });
    p.arms.forEach((arm) => q.push({ id: `${seed}${arm}`, seed, first, me, arm, a: me === "a" ? D : foe, b: me === "a" ? foe : D, flags: { a: me === "a" ? { ...flags, ...flagOf(arm) } : flags, b: me === "b" ? { ...flags, ...flagOf(arm) } : flags }, tier: T0 }));
    return q.shift();
  };
  await pool({ jobs, next, one: "book-one.mjs", on: (m, J) => {
    const o = open.get(J.seed); if (!o) return;
    o.res[J.arm] = { win: m.win ? (m.win === J.me ? 1 : 0) : null, turn: m.turn, runs: m.runs || [], not: m.not || "" };
    if (--o.left) return;
    open.delete(J.seed);
    const ev = notePractice(st, o.p, o.res);
    if (ev) say(`【ループ ${o.p.id}】${ev}`);
  } });
  return st.n - n0;
}
