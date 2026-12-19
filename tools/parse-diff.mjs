// 効果文の読み取り（effects.js / src/fx）を変えた時に、全カードの読み取りの前後差分をとる道具。
// 使い方：
//   1) 変更の前に   node tools/parse-diff.mjs save          … いまの読み取りを /tmp/dmlog-parse-snapshot.json に保存
//   2) 変更のあとに node tools/parse-diff.mjs diff          … 保存したものと比べ、読み取りが変わったカード名と枚数を出す
//      node tools/parse-diff.mjs diff --show 5              … 変わったカードのうち5枚の前後の手順も表示
//   保存先を変えるときは  --file <パス>
// 結果の枚数（「読み取りの差は上のN枚だけ」）をコミットの文に書くこと（docs/engine-spec/03-implementation-contract.md）。
// 担当 spec
import fs from "node:fs";

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const file = opt("--file", "/tmp/dmlog-parse-snapshot.json");
const show = +opt("--show", "0");
if (cmd !== "save" && cmd !== "diff") {
  console.log("使い方：node tools/parse-diff.mjs save|diff [--file パス] [--show N]");
  process.exit(2);
}

const E = await import(new URL("../src/effects.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const cards = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const arr = Array.isArray(cards) ? cards : Object.values(cards);
const byName = new Map(arr.map((x) => [x.n, x]));
const MODES = (E.trigKindsS1 ? E.trigKindsS1() : ["creature", "attack", "leave", "destroy", "start", "end"]).concat("spell");
const WATCH = ["enterWatchers", "leaveWatchers", "manaWatchers", "shieldWatchers", "bwinWatchers", "oppUseWatchers", "oppDiscardWatchers"].filter((k) => typeof E[k] === "function");

// グループの番号（g・ig・og など）は読むたびに変わる通し番号・乱数なので、カードごとに出てきた順の番号に置きかえて比べる
const GID = new Set(["g", "ig", "og", "gg", "gl", "rg", "mdg"]);
const strip = (v) => {
  const ids = new Map();
  const gid = (x) => (ids.has(x) ? ids.get(x) : (ids.set(x, "G" + ids.size), ids.get(x)));
  return JSON.stringify(v, (k, x) => (typeof x === "function" ? "fn" : x instanceof RegExp ? String(x) : x === Infinity ? "∞" : x === -Infinity ? "-∞" : typeof x === "number" && (GID.has(k) || (x >= 100000 && Number.isInteger(x) && /g$/.test(k))) ? gid(x) : x));
};
const snap = {};
const t0 = Date.now();
let errs = 0;
for (const n of Object.keys(texts).sort()) {
  const base = byName.get(n) || {};
  const card = { ...base, n, t: base.t || "クリーチャー", e: (texts[n] || [""])[0] };
  const out = {};
  for (const m of [...new Set(MODES)]) {
    try { const r = E.effectsOf(card, m); if (r && r.steps && r.steps.length) out[m] = r; } catch (e) { out[m] = "ERR " + e.message; errs++; }
  }
  for (const w of WATCH) {
    try { const r = E[w](card); if (r && r.length) out[w] = r; } catch (e) { out[w] = "ERR " + e.message; errs++; }
  }
  snap[n] = strip(out);
}
const ms = Date.now() - t0;

if (cmd === "save") {
  fs.writeFileSync(file, JSON.stringify(snap));
  console.log(`保存しました：${Object.keys(snap).length} 枚（${ms}ms、例外 ${errs}）→ ${file}`);
  process.exit(0);
}
if (!fs.existsSync(file)) { console.log(`先に node tools/parse-diff.mjs save を変更の前に走らせてください（${file} がありません）`); process.exit(2); }
const old = JSON.parse(fs.readFileSync(file, "utf8"));
const changed = Object.keys(snap).filter((n) => old[n] !== undefined && old[n] !== snap[n]);
const added = Object.keys(snap).filter((n) => old[n] === undefined);
console.log(`読み取りの差：${changed.length} 枚（新しいカード ${added.length} 枚、例外 ${errs}、${ms}ms）`);
changed.slice(0, 200).forEach((n) => console.log("  " + n));
if (changed.length > 200) console.log(`  …ほか ${changed.length - 200} 枚`);
changed.slice(0, show).forEach((n) => { console.log(`\n=== ${n}\n前：${old[n]}\n後：${snap[n]}`); });
process.exit(0);
