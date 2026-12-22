// 効果文だけを読ませて、アプリがどう読むか（effectsOf の手順）を出す（Claude Code 用）
// 使い方: node tools/fxtext.mjs "効果文" [--t クリーチャー] [--mode creature|spell]
const args = process.argv.slice(2);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const text = args.find((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
const { effectsOf } = await import(new URL("../src/effects.js", import.meta.url).href);
const c = { n: "テスト", e: text, t: opt("--t", "クリーチャー"), k: 5, c: ["火"], p: "5000" };
const r = effectsOf(c, opt("--mode", "creature")) || {};
(r.steps || []).forEach((s, i) => console.log(`${i + 1}. ${JSON.stringify(s).slice(0, 300)}`));
if (!(r.steps || []).length) console.log("手順なし");
