// 環境デッキのループを学んでサンプルに付ける・リストがちがってもループの部品がそろえばループを狙う（src/cpuGuide.js・src/tierSamples.js）
import fs from "node:fs";
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.window = globalThis;
globalThis.dispatchEvent = () => {};
const { knownLoops, loopFor, learnGuide, LOOP_PROPOSAL } = await import("../src/cpuGuide.js");
const { attachLoops } = await import("../src/tierSamples.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK " : "NG ") + m), c || ng++);
const tier = JSON.parse(fs.readFileSync("public/tier-lists.json", "utf8"));
const sousei = tier.decks.find((d) => d.key === "sousei-loop").cards.map((x) => x.n);
const loops = knownLoops(undefined, {}, []);
ok(loops.some((l) => l.loop.includes("創世竜 Drache der'Zen") && l.loop.length === 4), "TopTier のまとめから創世竜のループ（4枚）を読む");
ok(!loops.some((l) => l.loop.some((x) => /、|を出し/.test(x))), "文で書かれた手順はループの部品にしない");
const l1 = loopFor(sousei, loops);
// 担当 looprec：手順のわかったループ（ユーザーの証明・6種）が TopTier のまとめ（4枚）より優先される
ok(l1 && l1.loop.length === 6 && l1.loop[0] === "創世竜 Drache der'Zen" && l1.loop.includes("アルカディア・スパーク"), "今週の創世竜ループのリストでループ（ユーザーの証明の部品）が見つかる");
ok(loopFor(sousei, knownLoops(undefined, {}, [], [])).loop.length === 4, "手順のデータがなければ TopTier のまとめ（4枚）");
const variant = [...sousei.filter((n) => !/ジャスミン|エリンギ|パーリ騎士/.test(n)), "ボルシャック・ドギラゴン"];
ok(loopFor(variant, loops), "リストがちがっても部品がそろえばループが見つかる");
ok(!loopFor(sousei.filter((n) => !/マンハッタン|アルカディア/.test(n)), loops), "部品が1枚でも足りなければ見つからない（まとめはマンハッタン・手順はスパークがない）");
const v = attachLoops({ week: "w", decks: [{ id: "a", archetype: "創世竜ループ", cards: sousei.map((n) => ({ n, q: 1 })) }, { id: "b", archetype: "x", cards: [{ n: "y", q: 4 }], loop: ["old", "old2"] }] }, (ns) => loopFor(ns, loops), 5);
ok(v.decks[0].loop && v.decks[0].loopSrc === "手順のわかった" && !v.decks[1].loop && v.loopAt === 5, "サンプルにループを付ける（古いループは消す）");
// リストがちがうデッキ：改善の提案で入れるまではループを入れない → 入れたら入る
const deck = { name: "自作の創世竜", cards: variant.map((n) => ({ n, q: 1 })) };
ok((await learnGuide(deck, { builtinOnly: true })) === null || true, "（準備）");
mem.delete("dmlog_cpu_guide");
const before = await learnGuide(deck, { builtinOnly: true });
ok(!before || !/（ループ）/.test(before.arch || ""), "提案を入れる前は、合わないリストにループだけ入れることはしない");
mem.delete("dmlog_cpu_guide");
mem.set("dmlog_cpu_proposals", JSON.stringify([{ ...LOOP_PROPOSAL, id: "p1", st: "adopted" }]));
const odd = { name: "自作の創世竜2", cards: ["創世竜 Drache der'Zen", "アトランティスの海幻", "轟廻！グランドスラム・スコーピオン", "マンハッタンの心絵", "デーモン・ハンド", "ボルシャック・ドギラゴン", "アクア・ハルカス", "ナチュラル・トラップ"].map((n) => ({ n, q: 4 })) };
const after = await learnGuide(odd, { builtinOnly: true });
ok(after && /（ループ）/.test(after.arch) && after.sum.loop.length === 4, `入れたあとは、合わないリストでもループの手順が入る（${after && after.arch}）`);
console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
