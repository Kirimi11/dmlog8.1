// カード1枚の s1Watchers・s5Watchers の手順を出す。使い方：node tools/watch-of.mjs <カード名> [s1|s5]
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const { s1Watchers } = await import(R + "src/fx/s1.js");
const { s5Watchers } = await import(R + "src/fx/s5.js");
const { dayFix } = await import(R + "src/fx/daytext.js");
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const n = process.argv[2]; const only = process.argv[3];
const base = (Array.isArray(cards) ? cards : Object.values(cards)).find((x) => x.n === n) || {};
const card = { ...base, n, t: base.t || "クリーチャー", e: dayFix(n, (texts[n] || [""])[0]) };
for (const [tag, fn] of [["s1", s1Watchers], ["s5", s5Watchers]]) if (!only || only === tag) for (const w of fn(card) || []) console.log(tag, JSON.stringify({ ...w, d: undefined, ...(w.d ? { ev: w.d.ev, zone: w.d.zone } : {}) }).slice(0, 700));
