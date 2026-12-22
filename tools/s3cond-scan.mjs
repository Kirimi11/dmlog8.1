// 続き18：staticBuffs で条件なし（cond null）になったのに、文に条件（〜時・〜なら・〜れば・〜間）がある常在を探す。使い方：node tools/s3cond-scan.mjs [x]
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const { staticBuffs } = await import(R + "src/effects.js");
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const byName = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const out = [];
for (const n of Object.keys(texts).sort()) {
  const base = byName.get(n) || {};
  const card = { ...base, n, t: base.t || "クリーチャー", e: (texts[n] || [""])[0] };
  let bs; try { bs = staticBuffs(card) || []; } catch { continue; }
  for (const b of bs) {
    if (b.cond || b.per || b.unknown) continue;
    const t = String(b.sent || b.text || "");
    const head = t.split(/「|、このクリーチャーは|、自分の/)[0];
    if (/(?:時|なら|れば|間|場合|限り)、?/.test(head) && !/^(?:このクリーチャー|自分の[^、]*クリーチャー)は、?(?:「|パワー)/.test(t)) out.push([n, t]);
  }
}
console.log("cond-lost", out.length);
if (process.argv[2]) for (const x of out) console.log(x.join(" | ").slice(0, 220));
