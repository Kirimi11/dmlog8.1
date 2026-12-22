// 続き20：staticBuffs で読めない条件（unknown）が残る常在を条件の文ごとにまとめる。使い方：node tools/unk-scan.mjs [x]
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const { staticBuffs } = await import(R + "src/effects.js");
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const byName = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const g = new Map();
for (const n of Object.keys(texts).sort()) {
  const base = byName.get(n) || {};
  const card = { ...base, n, t: base.t || "クリーチャー", e: (texts[n] || [""])[0] };
  let bs; try { bs = staticBuffs(card) || []; } catch { continue; }
  for (const b of bs) {
    if (!b.unknown) continue;
    const k = String(b.condText || "?");
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(n + " | " + String(b.text || "").slice(0, 120));
  }
}
console.log("unknown kinds", g.size, "cards", [...g.values()].reduce((a, v) => a + v.length, 0));
for (const [k, v] of g) { console.log("■", k, v.length); if (process.argv[2]) for (const x of v.slice(0, 4)) console.log("  ", x); }
