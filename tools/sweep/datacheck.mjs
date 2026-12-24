// 担当 tsweep（12-24）：動かして確かめられなかったカードを、処理のデータ（読み取り結果）で確かめる
// 使い方：node tools/sweep/datacheck.mjs <names.json> > out.jsonl
//   カードの「〜時、」の文ごとに、どれかの読み方が手順を作れるかを見る（manual だけ・空なら「読めない」）
import fs from "node:fs";
const R = new URL("../..", import.meta.url).pathname;
const E = await import(R + "src/effects.js");
const S1 = await import(R + "src/fx/s1.js");
const S5 = await import(R + "src/fx/s5.js");
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const list = Array.isArray(cards) ? cards : Object.values(cards);
const names = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const ok = (x) => (Array.isArray(x) ? x.length > 0 : !!x);
for (const n of names) {
  const c0 = list.find((x) => x.n === n); if (!c0) continue;
  const tx = texts[n] || [];
  const faces = [{ ...c0, e: tx[0] || "" }, ...((c0.b || []).map((b, i) => ({ ...b, e: tx[i + 1] || "" })))];
  const r = { n, lines: [] };
  for (const f of faces) {
    for (const l0 of E.cleanText(f.e || "").split("\n")) {
      const l = l0.replace(/^\s*[■●]\s*/, "").trim();
      if (!/時、|時に、|たびに、|時まで|はじめに、|終わりに、/.test(l)) continue;
      const one = { ...f, e: l, b: undefined };
      let how = null;
      try { if (S1.handledElsewhereS1(l)) how = "other"; } catch { /* なし */ }
      try { if (!how && ok(S1.s1Watchers(one))) how = "s1"; } catch { /* なし */ }
      try { if (!how && ok(S5.s5Watchers(one))) how = "s5"; } catch { /* なし */ }
      if (!how) for (const k of E.trigKindsS1()) { try { const e = E.effectsOf(one, k); if (e && e.steps && e.steps.length && !e.steps.every((y) => y.k === "manual")) { how = "kind:" + k; break; } } catch { /* なし */ } }
      r.lines.push({ l: l.slice(0, 90), how });
    }
  }
  process.stdout.write(JSON.stringify(r) + "\n");
}
