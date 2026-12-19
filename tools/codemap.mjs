// 大きなファイルの「どこに何があるか」を行番号つきで出す（Claude Code 用：ファイルを丸ごと読まずに場所を決める）
// 使い方:
//   node tools/codemap.mjs src/SoloPlay.jsx           … 定義（const/let/function/class）の一覧と行番号
//   node tools/codemap.mjs src/SoloPlay.jsx cpu mana  … 名前かコメントにことばを含む定義だけ
//   node tools/codemap.mjs src/SoloPlay.jsx --depth 1 … 字下げが浅い定義だけ（0=ファイル直下、1=コンポーネント直下）
//   node tools/codemap.mjs --sizes                    … src と docs の大きいファイルの一覧（行数・おおよそのトークン数）
// 出たら Read の offset / limit でその付近だけ読む（1回 200〜400 行が目安）
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const root = new URL("../", import.meta.url).pathname;
if (args.includes("--sizes")) {
  const walk = (d) => readdirSync(join(root, d)).flatMap((f) => { const p = join(d, f); return statSync(join(root, p)).isDirectory() ? walk(p) : [p]; });
  const rows = ["src", "docs", "api"].flatMap(walk).filter((p) => /\.(jsx?|mjs|md)$/.test(p))
    .map((p) => { const s = readFileSync(join(root, p), "utf8"); return { p, lines: s.split("\n").length, tok: Math.round((s.match(/[\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef]/g) || []).length * 0.9 + s.length * 0.28) }; })
    .sort((a, b) => b.tok - a.tok).slice(0, 25);
  rows.forEach((r) => console.log(`${String(r.lines).padStart(6)}行  約${String(Math.round(r.tok / 1000)).padStart(4)}千トークン  ${r.p}`));
  console.log("（約1万トークンを超えるファイルは丸ごと読まない）");
  process.exit(0);
}
const file = args.find((a) => !a.startsWith("--"));
if (!file) { console.log("使い方: node tools/codemap.mjs <ファイル> [ことば…] [--depth N] / --sizes"); process.exit(1); }
const di = args.indexOf("--depth");
const maxDepth = di >= 0 ? Number(args[di + 1]) : Infinity;
const words = args.filter((a, i) => a !== file && !a.startsWith("--") && !(di >= 0 && i === di + 1)).map((w) => w.toLowerCase());
const lines = readFileSync(join(root, file), "utf8").split("\n");
const re = /^(\s*)(?:export\s+)?(?:default\s+)?(?:async\s+)?(function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)\s*(=\s*(?:useCallback|useMemo|useRef|useState|React\.memo|memo|async|\(|function|[A-Za-z_$][\w$]*\s*=>)|\(|extends|\{)?/;
let n = 0;
lines.forEach((l, i) => {
  const m = l.match(re);
  if (!m) return;
  const depth = Math.floor(m[1].replace(/\t/g, "  ").length / 2);
  if (depth > maxDepth || depth > 2) return;
  if (m[2] !== "function" && m[2] !== "class" && !m[4] && depth > 0) return; // 字下げのある const は関数・フックだけ
  const note = (l.match(/\/\/\s*(.*)$/) || (lines[i - 1] || "").match(/^\s*\/\/\s*(.*)$/) || [])[1] || "";
  const hay = (m[3] + " " + note).toLowerCase();
  if (words.length && !words.some((w) => hay.includes(w))) return;
  n++;
  console.log(`${String(i + 1).padStart(6)} ${"  ".repeat(depth)}${m[3]}${note ? "  // " + note.slice(0, 80) : ""}`);
});
console.log(`（${n}件 / ${lines.length}行）`);
