// カード1枚の情報を短く出す（Claude Code 用。public/*.json を丸ごと読まずに済ませる）
// 使い方:
//   node tools/card.mjs <カード名>            … 文明・コスト・種類・効果文
//   node tools/card.mjs <カード名> --fx       … アプリが効果文をどう読んだか（effectsOf の手順）も出す
//   node tools/card.mjs <カード名> --qa [N]   … 公式Q&Aを最大N件（既定5件。質問と答えの先頭だけ）
//   node tools/card.mjs --find <ことば>       … 名前にことばを含むカードを最大20件
import { readFileSync } from "node:fs";
import { findCard } from "./cpu-cards.mjs";

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const val = (f, d) => { const i = args.indexOf(f); const v = i >= 0 ? Number(args[i + 1]) : NaN; return Number.isFinite(v) ? v : d; };
const name = args.find((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1] === "--qa" && /^\d+$/.test(a)));
const cut = (s, n) => { s = String(s || "").replace(/\r/g, "").replace(/\n+/g, " / "); return s.length > n ? s.slice(0, n) + "…" : s; };

if (flag("--find")) {
  const w = args[args.indexOf("--find") + 1] || "";
  const list = JSON.parse(readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
  const hit = list.filter((c) => (c.n || "").includes(w)).slice(0, 20);
  console.log(hit.length ? hit.map((c) => `${c.n}（${(c.c || []).join("")} ${c.k} ${c.t}）`).join("\n") : "見つかりません");
  process.exit(0);
}
if (!name) { console.log("使い方: node tools/card.mjs <カード名> [--fx] [--qa N] / --find <ことば>"); process.exit(1); }

const c = findCard(name);
if (!c) { console.log(`見つかりません: ${name}（--find で名前の一部から探せます）`); process.exit(1); }
const faces = [c, ...(c.b || [])];
faces.forEach((f, i) => {
  console.log(`${i ? "【下の面】" : "【カード】"}${f.n}`);
  console.log(`  文明:${(f.c || c.c || []).join("・")} コスト:${f.k ?? ""} 種類:${f.t ?? ""} 種族:${(f.r || []).join("・")} パワー:${f.p ?? ""}`);
  console.log(`  効果: ${f.e ? f.e.replace(/\r/g, "").split("\n").join("\n        ") : "（なし）"}`);
});

if (flag("--fx")) {
  const { effectsOf } = await import(new URL("../src/effects.js", import.meta.url).href);
  for (const mode of ["creature", "spell"]) {
    let r = null;
    try { r = effectsOf(c, mode); } catch (e) { console.log(`  [${mode}] 読み取りでエラー: ${e.message}`); continue; }
    if (!r) continue;
    const steps = r.steps || [];
    console.log(`アプリの読み取り[${mode}]: 手順${steps.length}個${r.manual ? "（手で処理あり）" : ""}`);
    steps.slice(0, 30).forEach((s, i) => console.log(`  ${i + 1}. ${cut(JSON.stringify(s), 220)}`));
    const rest = Object.keys(r).filter((k) => k !== "steps");
    if (rest.length) console.log(`  そのほかの項目: ${cut(JSON.stringify(Object.fromEntries(rest.map((k) => [k, r[k]]))), 400)}`);
  }
}

if (flag("--qa")) {
  const n = val("--qa", 5);
  const qa = JSON.parse(readFileSync(new URL("../public/qa.json", import.meta.url), "utf8"));
  const idx = faces.flatMap((f) => qa.by[f.n] || []).concat(qa.by[c.n] || []);
  const uniq = [...new Set(idx)];
  console.log(`公式Q&A: ${uniq.length}件（${Math.min(n, uniq.length)}件を表示）`);
  uniq.slice(0, n).forEach((i) => { const [id, date, q, a] = qa.q[i]; console.log(`- [${id} ${date}] Q: ${cut(q, 260)}\n  A: ${cut(a, 260)}`); });
}
