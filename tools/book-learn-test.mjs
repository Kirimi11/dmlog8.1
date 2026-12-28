// ループの盤面を作る所まで（cpuBookPlan.js）と、その練習（cpuBookLearn.js・cpuBookBg.js・book-lib.mjs）
import fs from "node:fs";
const mem = {}; globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const { bookPlan, short, whyNot, KNOBS } = await import("../src/cpuBookPlan.js"), { booksOf } = await import("../src/cpuBook.js"), L = await import("../src/cpuBookLearn.js"), { rng } = await import("../src/headless/rng.js");
let ng = 0; const ok = (c, t) => { console.log(`${c ? "OK" : "NG"} ${t}`); if (!c) ng++; };
const R = new URL("../public/", import.meta.url), book = JSON.parse(fs.readFileSync(new URL("cpu-loops.json", R))), decks = JSON.parse(fs.readFileSync(new URL("cpu-loop-decks.json", R)));
const names = (d) => d.cards.flatMap((c) => Array(c.q).fill(c.n));
ok(decks.length > 50 && decks.every((d) => names(d).length === 40 && d.cards.every((c) => c.q <= 4 && c.q > 0)), `練習用のデッキ ${decks.length}個：どれも40枚・同じカードは4枚まで`);
{ const l = decks.filter((d) => !booksOf(names(d), book).some((b) => b.id === d.id)); ok(!l.length, `どのデッキも、その手順書の部品がそろっている ${l.map((d) => d.id)}`); }
const Z = book.find((b) => b.id === "zorge"), E = { hand: [], mana: [], battle: [], grave: [] };
ok(short(Z, E).n === 3 && bookPlan([Z], E) === null, "3枚足りない：何も目指さない（ふつうに戦う）");
{ const p = bookPlan([Z], { ...E, battle: ["偽りの名 ゾルゲ"], hand: ["黒神龍ザルバ"] });
  ok(p && p.n === 1 && p.miss[0].n === "偽りの名 ジェームズ" && p.parts.some((x) => x.k === "stand" && x.n === "偽りの名 ジェームズ") && p.parts.some((x) => x.k === "spare" && x.n === "黒神龍ザルバ") && p.keep.has("黒神龍ザルバ"), "あと1枚：足りない部品を立てる・手札の部品は残す"); }
ok(!bookPlan([Z], { ...E, battle: ["偽りの名 ゾルゲ"], hand: ["黒神龍ザルバ", "黒神龍ザルバ"] }).keep.has("黒神龍ザルバ"), "同じ部品がもう1枚ある時は、使ってよい");
ok(bookPlan([Z], { ...E, battle: ["偽りの名 ゾルゲ"], hand: ["黒神龍ザルバ"] }, () => null) === null && bookPlan([Z], { ...E, battle: ["偽りの名 ゾルゲ"], hand: ["黒神龍ザルバ"] }, undefined, () => 0) === null, "選んでいない手順書・得のないループは目指さない");
ok(/来なかった/.test(whyNot({ n: 1, miss: [{ n: "X", z: "battle" }] }, E)) && /墓地に行った/.test(whyNot({ n: 1, miss: [{ n: "X", z: "battle" }] }, { ...E, grave: ["X"] })), "そろわなかった訳を言える");
// 練習の進み方（作り物の対戦）
const env = [{ name: "甲", rate: 20, cards: [] }, { name: "乙", rate: 10, cards: [] }, { name: "丙", rate: 5, cards: [] }];
const run = (gain, seed) => { const st = L.blankBkl(), r = rng(seed), foes = {}; let g = 0;
  for (let i = 0; i < 400; i++) { const p = L.nextPractice(st, [decks[0]], env, r); if (!p) break; (foes[p.fixed ? "f" : "v"] = foes[p.fixed ? "f" : "v"] || new Set()).add(p.foe.name); const u = r(), res = {}; for (const a of p.arms) (res[a] = { win: u < 0.3 + (a === "n2" ? gain : 0) ? 1 : 0, runs: a === "off" ? [] : [{ t: 6, ok: true }] }), g++; L.notePractice(st, p, res); }
  return { st, T: st.d[decks[0].id], foes, g }; };
{ const x = run(0.4, 1), y = run(0, 2);
  ok(x.T.ph === "good" && x.T.pick === "n2" && L.bookGoods(x.st).length === 1, "勝ちが増える集め方は見つかる");
  ok(y.T.ph === "none" && !L.bookGoods(y.st).length, "増えなければ提案に出さない");
  ok(x.foes.f.size === 1 && x.foes.v.size > 1, "相手は、いつも同じ1つと、いろいろの両方");
  const c = L.cleanGoods(JSON.parse(JSON.stringify(L.bookGoods(x.st)))), q = L.cloudBook(c, decks, book)[0];
  ok(q && q.kind === "book" && q.data.k === "n2" && q.data.ids.includes("zorge") && /ゾルゲ/.test(q.title) && !L.cleanGoods([{ id: "<b>", k: "n2", p: 1, w: 1, l: 0 }, { id: "a", k: "zz", p: 1, w: 1, l: 0 }]).length, "提案の形・おかしい結果は読まない"); ok(/そろった/.test(L.bookLine(x.T)), L.bookLine(x.T)); }
// アプリの中：1組の自己対戦につき1試合。途中で止めても続きから
{ const { bookGame } = await import("../src/cpuBookBg.js"); globalThis.fetch = async () => ({ ok: true, json: async () => book }); globalThis.window = globalThis.window || { dispatchEvent() {} };
  const seen = []; const play = async (a, b, o) => { seen.push([o.seed, a.name + b.name, JSON.stringify(o.flagsA), JSON.stringify(o.flagsB)]); o.onEnd({ __dmlogBook: [] }, { __dmlogBook: [] }, {}); return { win: "a", turn: 9 }; };
  const o = { play, say() {}, stop: () => false, flags: { moves: 1 }, rnd: rng(5), decks: env, list: [decks[0]] };
  for (let i = 0; i < 5; i++) await bookGame({ ...o });
  ok(new Set(seen.map((x) => x[0])).size === 1 && new Set(seen.map((x) => x[2] + x[3])).size === 5 && L.loadBkl().d[decks[0].id].r === 1, "5試合で1回：同じ配りで、集め方だけちがう");
  ok(L.asLoops([{ name: "甲", cards: decks[0].cards }, env[1]], book, "env").map((d) => d.id).join() === "env-zorge", "部品が全部ある環境デッキも練習する");
  await bookGame({ ...o, mine: [{ name: "わたしの", cards: decks[1].cards }] }); ok(/わたしの/.test(seen[5].join()) , "本人のデッキに部品があれば、先にそれで練習"); }
process.exit(ng ? 1 : 0);
