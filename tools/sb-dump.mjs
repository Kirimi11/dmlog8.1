// 続き18：全カードの staticBuffs を書き出す（前後の比較用）。使い方：node tools/sb-dump.mjs 出力先
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const { staticBuffs } = await import(R + "src/effects.js");
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const byName = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const out = {};
for (const n of Object.keys(texts).sort()) {
  const base = byName.get(n) || {};
  try { const b = staticBuffs({ ...base, n, t: base.t || "クリーチャー", e: (texts[n] || [""])[0] }) || []; if (b.length) out[n] = JSON.stringify(b.map(({ text, sent, ...r }) => r)); } catch (e) { out[n] = "ERR"; }
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
