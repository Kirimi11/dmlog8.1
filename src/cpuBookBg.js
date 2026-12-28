// アプリの自己対戦のうち、ループの盤面を作る練習（cpuSelfBg.js から、1組ごとに1試合だけ。全体の1割まで）。しくみは cpuBookLearn.js
// 本人のデッキに手順書の部品が全部あれば、そのデッキで先に練習する（中身は端末の中だけ）
import { cpuFlags } from "./cpuFlags.js";
import { envDecks } from "./cpuSelfDecks.js";
import { loadBook } from "./cpuBook.js";
import { propose } from "./cpuPropose.js";
import { whyNot } from "./cpuBookPlan.js";
import { loadBkl, saveBkl, nextPractice, notePractice, flagOf, bookProposal, asLoops, recipesOf } from "./cpuBookLearn.js";

let L = null;
const loops = async () => (L = L || (await fetch(`${(import.meta.env && import.meta.env.BASE_URL) || "/"}cpu-loop-decks.json`).then((r) => (r.ok ? r.json() : [])).catch(() => [])));
export async function bookGame({ play, say, stop, flags = cpuFlags(), rnd = Math.random, decks = envDecks(), mine = [], list = null }) {
  const st = loadBkl();
  const all = list || (await loops()), book = await loadBook();
  if (!st.cur) {
    const p = nextPractice(st, asLoops(mine, book, "my"), decks, rnd) || nextPractice(st, asLoops(decks, book, "env"), decks, rnd) || nextPractice(st, all, decks, rnd);
    if (!p) return null;
    st.cur = { id: p.id, r: p.r, ph: p.ph, arms: p.arms, deck: { name: p.deck.name, cards: p.deck.cards }, foe: { name: p.foe.name, cards: p.foe.cards }, me: rnd() < 0.5 ? "a" : "b", seed: Math.floor(rnd() * 1e9), res: {} };
    saveBkl(st);
  }
  const c = st.cur, arm = c.arms.find((a) => !c.res[a]), me = c.me, f = { ...flags, ...flagOf(arm) };
  say({ phase: `ループの練習：盤面を作る所まで（${arm === "off" ? "集めない時と、くらべている" : "集め方を試している"}）`, a: `CPU（${(me === "a" ? c.deck : c.foe).name}）`, b: `CPU（${(me === "a" ? c.foe : c.deck).name}）` });
  let runs = [], near = null;
  const r = await play(me === "a" ? c.deck : c.foe, me === "a" ? c.foe : c.deck, {
    seed: c.seed, first: c.seed % 2 ? "a" : "b", flagsA: me === "a" ? f : flags, flagsB: me === "b" ? f : flags,
    onEnd(wa, wb) { const w = me === "a" ? wa : wb; (runs = (w.__dmlogBook || []).map((x) => ({ t: x.turn, ok: !!x.ok }))), (near = w.__dmlogBookNear || null); },
  });
  if (stop() || !r) return null;
  c.res[arm] = { win: r.win ? (r.win === me ? 1 : 0) : null, turn: r.turn, runs, not: runs.some((x) => x.ok) ? "" : whyNot(near, {}) };
  if (c.arms.every((a) => c.res[a])) {
    delete st.cur;
    if (notePractice(st, c, c.res) === "good") propose(bookProposal({ id: c.id, k: st.d[c.id].pick, ...st.d[c.id].c }, c.deck.name, "この端末の自己対戦（相手は環境デッキ）", recipesOf(c.deck, book).map((b) => b.id)));
  }
  saveBkl(st);
  say({ last: r.win ? `${(r.win === "a") === (me === "a") ? c.deck.name : c.foe.name}の勝ち` : "決着しませんでした", ended: true });
  return r;
}
