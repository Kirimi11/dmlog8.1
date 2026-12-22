// 数に出ない穴（s1Watchers・s5Watchers の手順に manual／opp が残るカード）を数える。使い方：node tools/hole-count.mjs [x＝一覧も出す]
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const { s1Watchers } = await import(R + "src/fx/s1.js");
const { s5Watchers } = await import(R + "src/fx/s5.js");
const { dayFix } = await import(R + "src/fx/daytext.js");
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const byName = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const out = [];
const bad = (v) => { let r = null; const w = (x) => { if (!x || typeof x !== "object" || r) return; if (Array.isArray(x)) return x.forEach(w); if (x.k === "manual" || x.k === "opp") r = x.k + ":" + String(x.text || "").slice(0, 90); for (const k in x) if (typeof x[k] === "object") w(x[k]); }; w(v); return r; };
for (const n of Object.keys(texts).sort()) {
  const base = byName.get(n) || {};
  const card = { ...base, n, t: base.t || "クリーチャー", e: dayFix(n, (texts[n] || [""])[0]) };
  for (const [tag, fn] of [["s1", s1Watchers], ["s5", s5Watchers]]) {
    let ws; try { ws = fn(card); } catch (e) { out.push([n, tag, "ERR " + e.message]); continue; }
    for (const w of ws || []) { const b = bad(w); if (b) out.push([n, tag, (w.ev || w.k || "") + " " + b]); }
  }
}
const names = new Set(out.map((x) => x[0]));
console.log("holes cards", names.size, "items", out.length);
if (process.argv[2]) for (const x of out) console.log(x.join(" | "));
