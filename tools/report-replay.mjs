// 報告の盤面から同じ場面を作って動かす：node tools/report-replay.mjs <報告の JSON> [--back N] [--cpu] [--click "ボタンの字" …]
//   --back N：N手前の盤面から（その時の処理の途中も戻す。0＝報告した時の場面）／--cpu：CPU側の盤面で
//   --click：その字のボタンを順に押す。画面のボタン・処理の途中の表示・エラーを出す
// 要るもの：esbuild と jsdom（tools/render-test.mjs と同じ）。相手のいる対戦の報告は「相手の盤面が見えている一人回し」として開く（相手の返事は来ない）。
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { bootOf, unpack } from "../src/report/reportCore.js";
const R = new URL("..", import.meta.url).pathname;
const a = process.argv.slice(2);
const at = (k) => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
if (!a[0] || a[0].startsWith("--")) { console.log("使い方：node tools/report-replay.mjs <報告の JSON> [--back N] [--cpu] [--click 字 …]"); process.exit(1); }
const r = JSON.parse(fs.readFileSync(path.resolve(a[0]), "utf8"));
if (!r.board) { console.log("盤面がついていない報告です"); process.exit(1); }
const b = unpack(JSON.parse(r.board));
const { boot, rows } = bootOf(a.includes("--cpu") ? b.cpu : b.me, +at("--back") || 0);
if (process.env.BOOT_ONLY) { console.log(JSON.stringify({ turn: boot.entries[boot.entries.length - 1].st.turn, fx: !!boot.fx, steps: boot.entries.length })); process.exit(0); }
const eb = path.join(R, "node_modules/.bin/esbuild");
if (!fs.existsSync(eb)) { console.log("esbuild がありません（node_modules が要ります）"); process.exit(1); }
const out = path.join(os.tmpdir(), `dmlog-replay-${process.pid}.mjs`);
const s = spawnSync(eb, ["tools/ui/harness.jsx", "--bundle", "--format=esm", "--platform=node", `--outfile=${out}`, "--jsx=automatic", "--loader:.png=dataurl", "--loader:.svg=dataurl", "--loader:.jpg=dataurl", "--loader:.webp=dataurl", '--define:import.meta.env={"BASE_URL":"/","PROD":false,"DEV":true,"MODE":"test"}'], { cwd: R, encoding: "utf8" });
if (s.status) { console.log(s.stderr); process.exit(1); }
process.env.BUNDLE = pathToFileURL(out).href;
process.env.KEEP = "1";
globalThis.__REPLAY = { boot, rows };
const { el, act, errs, btns } = await import("./ui/run.mjs");
const safe = (x) => String(x).replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").slice(0, 200);
for (let i = 0; i < a.length; i++) {
  if (a[i] !== "--click") continue;
  const t = [...el.querySelectorAll("button")].find((x) => x.textContent.trim().includes(a[i + 1]) || x.getAttribute("aria-label") === a[i + 1]);
  console.log(t ? `押した：${a[i + 1]}` : `ボタンがない：${a[i + 1]}`);
  if (t) await act(async () => { t.click(); await new Promise((q) => setTimeout(q, 400)); });
}
console.log("ボタン：" + btns().map(safe).slice(0, 60).join(" | "));
console.log(errs.length ? "エラー：\n" + errs.slice(0, 5).map(safe).join("\n") : "エラーなし");
fs.unlinkSync(out);
process.exit(errs.length ? 2 : 0);
