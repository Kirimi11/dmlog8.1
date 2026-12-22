// 全カードの読み取り結果を書き出し、前回と比べる（読み方を変えたときの戻りを見つける）
// 使い方：node tools/parse-diff.mjs save <file>   … いまの結果を保存
//         node tools/parse-diff.mjs diff <file>   … 保存した結果と比べ、変わったカードと手順を表示
import fs from "fs";
const R = new URL("../", import.meta.url).pathname;
const E = await import(R + "src/effects.js");
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const by = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const MODES = ["creature", "spell", "attack", "destroy", "leave", "block", "start", "end", "castme", "tapped", "unblk", "tt"];
const norm = (s) => String(s || "").replace(/"(ig|g|rg|gg|og|gl)":\d+,?/g, "");
const out = {};
for (const [n, v] of Object.entries(texts)) {
  const c = { ...(by.get(n) || {}), n, e: v[0] };
  const o = [];
  for (const m of MODES) { let r; try { r = E.effectsOf(c, m); } catch { continue; } if (r && r.steps && r.steps.length) o.push(m + ":" + norm(JSON.stringify(r.steps))); }
  out[n] = o.join("\n");
}
const [cmd, file] = process.argv.slice(2);
if (cmd === "save") { fs.writeFileSync(file, JSON.stringify(out)); console.log("保存しました", Object.keys(out).length); }
else {
  const a = JSON.parse(fs.readFileSync(file, "utf8"));
  const d = Object.keys(out).filter((k) => a[k] !== out[k]);
  console.log(`変わったカード ${d.length}枚`);
  for (const k of d.slice(0, +(process.env.N || 80))) {
    const x = new Set(String(a[k] || "").split("},{")), y = String(out[k]).split("},{").filter((p) => !x.has(p));
    console.log(k, "|", (y[0] || "(減った)").slice(0, 160));
  }
}
