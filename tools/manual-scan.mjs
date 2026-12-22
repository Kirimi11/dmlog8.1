// 続き18：effectsOf の各モード（出た時・唱えた時・攻撃する時など）に k:"manual" が残るカードを数える。使い方：node tools/manual-scan.mjs [x＝一覧]
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const { effectsOf } = await import(R + "src/effects.js");
const { dayFix } = await import(R + "src/fx/daytext.js");
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const byName = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const MODES = ["creature", "spell", "attack", "block", "start", "end", "oppend", "leave", "destroy", "oppatk", "atkend", "unblk", "bwin"];
const out = [];
const bad = (v) => { let r = null; const w = (x) => { if (!x || typeof x !== "object" || r) return; if (Array.isArray(x)) return x.forEach(w); if (x.k === "manual") r = String(x.text || ""); Object.values(x).forEach(w); }; w(v); return r; };
for (const n of Object.keys(texts).sort()) {
  const base = byName.get(n) || {};
  const card = { ...base, n, t: base.t || "クリーチャー", e: dayFix(n, (texts[n] || [""])[0]) };
  for (const m of MODES) {
    let r; try { r = effectsOf(card, m); } catch (e) { out.push([n, m, "ERR " + e.message]); continue; }
    const b = r && bad(r.steps); if (b) { out.push([n, m, b]); break; }
  }
}
console.log("manual cards", out.length);
if (process.argv[2]) for (const x of out) console.log(x.join(" | ").slice(0, 200));
