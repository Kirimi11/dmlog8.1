// 担当 looprec：環境のループデッキの手順（src/data/loopRecipes.js）→ サンプルに付ける・CPU のコンボの道すじ（src/cpuGuide.js・src/tierSamples.js）
import fs from "node:fs";
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.window = globalThis;
globalThis.dispatchEvent = () => {};
const { LOOP_RECIPES } = await import("../src/data/loopRecipes.js");
const g = await import("../src/cpuGuide.js");
const { attachLoops, recipeLoop } = await import("../src/tierSamples.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK " : "NG ") + m), c || ng++);
const all = new Set(JSON.parse(fs.readFileSync("public/cards.json", "utf8")).map((c) => c.n));
// 1) 部品・そのデッキらしいカードはすべてアプリのカード名
LOOP_RECIPES.forEach((r) => {
  const bad = [...r.pieces, ...(r.core || []), ...Object.keys(r.need || {})].filter((n) => !all.has(n));
  ok(!bad.length && r.pieces.length >= 2 && r.steps.length >= 2 && r.fin && ["infinite", "bigturn", "parts"].includes(r.kind), `${r.arch}：部品${r.pieces.length}・手順${r.steps.length}・カード名OK${bad.length ? "（ない：" + bad.join("・") + "）" : ""}`);
  ok(!r.cpu || (r.kind === "infinite" && ["proof", "wiki"].includes(r.sure)), `${r.arch}：CPU に入れるのは手順の確かな無限ループだけ`);
});
const ids = new Set(LOOP_RECIPES.map((r) => r.id));
ok(ids.size === LOOP_RECIPES.length, "id が重ならない");
// 2) 創世竜はユーザーの証明どおり
const so = LOOP_RECIPES.find((r) => r.id === "sousei-atlantis");
ok(so && so.need["創世竜 Drache der'Zen"] === 2 && ["轟廻！グランドスラム・スコーピオン", "アトランティスの海幻", "アルカディア・スパーク", "パーリ騎士の心絵", "グレートブルーの海幻"].every((n) => so.pieces.includes(n)) && /相手が1枚引く/.test(so.steps[0]), "創世竜：2体・スコーピオン・アトランティス・スパーク・パーリ騎士・グレートブルー、スパークは相手が引くモード");
// 3) 今週の Tier サンプルに付ける（部品のそろうもの）
const tier = JSON.parse(fs.readFileSync("public/tier-lists.json", "utf8"));
const v = attachLoops({ week: tier.week, decks: tier.decks.map((d) => ({ ...d, cards: d.cards })) }, (ns) => recipeLoop(g, ns) || g.loopFor(ns, g.knownLoops(undefined, {}, [])), 7);
const by = (k) => v.decks.find((d) => d.key === k);
const s = by("sousei-loop");
ok(s && s.loop.length === 6 && s.loopSteps.length >= 5 && s.loopKind === "infinite" && /確かめた手順/.test(s.loopSrc) && s.loopCpu === undefined, `創世竜ループのサンプルに手順つきで付く（${s && s.loopSrc}）`);
const j = by("jokers");
ok(j && j.loopKind === "bigturn" && j.loopCpu === false && j.loopSteps.length, "ジョーカーズのサンプルには「大きいターン」として付く（CPU には入れない）");
ok(["redzone", "demonio", "viride"].every((k) => !(by(k) || {}).loop), "ループのないデッキには付かない");
console.log("付いたサンプル：" + v.decks.filter((d) => d.loop).map((d) => `${d.archetype}（${d.loopKind || "ループ"}）`).join("・"));
// 4) knownLoops：見せるだけ（loopCpu:false）のサンプルは CPU に入れない・手順の確かなものは入る
const kl = g.knownLoops(undefined, {}, v.decks);
ok(!kl.some((l) => /ジョーカーズ/.test(l.arch) && l.loop.includes("Dr.富士山ッピング")), "大きいターン（ジョーカーズ）は CPU のループに入れない");
ok(kl.some((l) => l.rid === "hibana-spainer") && !kl.some((l) => l.rid === "fiona-akashic"), "ヒバナ（解説ページの無限ループ）は入る・フィオナ（大きいターン）は入らない");
// 5) CPU：そのデッキのリストならいつも・ちがうリストは改善の提案を入れた時だけ
const sousei = by("sousei-loop").cards.map((x) => x.n);
mem.delete("dmlog_cpu_proposals");
mem.delete("dmlog_cpu_guide");
const r1 = await g.learnGuide({ name: "創世竜", cards: sousei.map((n) => ({ n, q: 2 })) }, { builtinOnly: true });
ok(r1 && r1.ok && r1.sum.loop.length === 6 && r1.sum.loop.includes("アルカディア・スパーク"), `そのデッキのリスト：ループの部品（6種）が入る（${r1 && r1.arch}）`);
const hib = ["撃髄医 スパイナー", "百発人形マグナム", "暴発秘宝ベンゾ", "月を閉じ込めたヒバナ", "影世界のシクミ", "デーモン・ハンド", "アクア・ハルカス", "ナチュラル・トラップ"];
mem.delete("dmlog_cpu_guide");
const r2 = await g.learnGuide({ name: "ヒバナ", cards: hib.map((n) => ({ n, q: 4 })) }, { builtinOnly: true });
ok(r2 && /ヒバナループ（ループ）/.test(r2.arch) && r2.sum.loop.length === 4, `ヒバナのリスト：提案なしでもループが入る（${r2 && r2.arch}）`);
const odd = ["創世竜 Drache der'Zen", "轟廻！グランドスラム・スコーピオン", "アトランティスの海幻", "パーリ騎士の心絵", "グレートブルーの海幻", "アルカディア・スパーク", "デーモン・ハンド", "ボルシャック・ドギラゴン", "アクア・ハルカス", "ナチュラル・トラップ", "ホーリー・スパーク", "スパイラル・ゲート"];
ok(g.recipeFor(odd, { cpu: true }) && !g.recipeFor(odd, { cpu: true, match: true }), "部品はそろうが、創世竜らしいカードが半分ない → そのデッキのリストではない");
mem.delete("dmlog_cpu_guide");
const r3 = await g.learnGuide({ name: "自作", cards: odd.map((n) => ({ n, q: 3 })) }, { builtinOnly: true });
ok(!r3 || !/（ループ）/.test(r3.arch || ""), "ちがうリスト：提案を入れる前はループを入れない");
mem.delete("dmlog_cpu_guide");
mem.set("dmlog_cpu_proposals", JSON.stringify([{ ...g.LOOP_PROPOSAL, id: "p1", st: "adopted" }]));
const r4 = await g.learnGuide({ name: "自作2", cards: odd.map((n) => ({ n, q: 3 })) }, { builtinOnly: true });
ok(r4 && /創世竜ループ（ループ）/.test(r4.arch) && r4.sum.loop.length === 6, `ちがうリスト：提案を入れたあとはユーザーの証明の部品でループを狙う（${r4 && r4.arch}）`);
console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
