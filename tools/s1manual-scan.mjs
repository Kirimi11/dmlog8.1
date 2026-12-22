// 続き20：s1Watchers（「〜時」の読み取り）に k:"manual"・manualOnly が残るカード。使い方：node tools/s1manual-scan.mjs [x]
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const { s1Watchers } = await import(R + "src/fx/s1.js");
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const byName = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const out = [];
const bad = (v) => { let r = null; const w = (x) => { if (!x || typeof x !== "object" || r) return; if (Array.isArray(x)) return x.forEach(w); if (x.k === "manual" || x.manualOnly) r = String(x.text || x.ev || ""); Object.values(x).forEach(w); }; w(v); return r; };
for (const n of Object.keys(texts).sort()) {
  const base = byName.get(n) || {};
  const card = { ...base, n, t: base.t || "クリーチャー", e: (texts[n] || [""])[0] };
  let r; try { r = s1Watchers(card); } catch (e) { out.push([n, "ERR " + e.message]); continue; }
  const b = bad(r); if (b) out.push([n, (r.find((w) => bad(w)) || {}).ev || "", b]);
}
console.log("s1 manual cards", out.length);
if (process.argv[2]) for (const x of out) console.log(x.join(" | ").slice(0, 220));
