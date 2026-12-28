// 処理中の画面の「いま処理している能力の文」が、正しい行を出すか（12-29）：node tools/effline-test.mjs
import { readFileSync } from "node:fs"; import { effLine, effLines } from "../src/effLine.js"; import { effectsOf } from "../src/effects.js";
const T = JSON.parse(readFileSync(new URL("../public/cards-text.json", import.meta.url))), L = JSON.parse(readFileSync(new URL("../public/cards.json", import.meta.url)));
let n = 0, ok = 0, none = 0; const bad = [], cut = (g) => (g.length > 90 ? g.slice(0, 90) + "…" : g);
for (const c of L) {
  const t = T[c.n]; if (!t || c.b) continue; const card = { ...c, e: t[0] }, raw = String(t[0]).split("\n"); if (effLines(card).length < 2) continue;
  for (const kind of ["creature", "attack"]) {
    const run = (e) => { try { const r = effectsOf({ ...card, e }, kind); return r && r.steps && r.steps.length ? r.steps : null; } catch { return null; } };
    const all = run(t[0]); if (!all) continue; const j = JSON.stringify(all), src = raw.find((l) => JSON.stringify(run(l)) === j), g = src && effLines({ e: src })[0]; if (!g) continue;
    n++; const b = effLine(card, { kind, steps: all }); if (b === cut(g)) ok++; else if (b == null) none++; else bad.push(c.n);
  }
}
const jz = effLine({ e: T["邪龍 ジャジーブラッド"][0] }, { kind: "creature", steps: effectsOf({ e: T["邪龍 ジャジーブラッド"][0], t: "クリーチャー" }, "creature").steps });
const good = n > 2500 && bad.length <= 14 && /^このクリーチャーが出た時/.test(jz || "");
console.log(`${good ? "OK" : "NG"} 能力の文：${n}件のうち 正しい ${ok}・出さない ${none}・ちがう行 ${bad.length}（前は126）`, good ? "" : `${jz} ${bad.join(" ")}`); process.exit(good ? 0 : 1);
