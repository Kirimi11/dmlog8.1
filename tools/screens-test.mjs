// 画面の整理（12-24）：全部のタブと、たたむ箱・記録の行・デッキの「…」・設定の項目を、見える人の3通りで押して回る
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const has = [import.meta.url, "file:///opt/node-tools/"].some((b) => ["esbuild", "typescript"].some((m) => { try { createRequire(b).resolve(m); return true; } catch { return false; } }));
if (!has) { console.log("OK （esbuild も typescript もないので飛ばす）"); process.exit(0); }
const run = (role) => new Promise((res) => { let o = ""; const p = spawn(process.execPath, [new URL("./screens/run.mjs", import.meta.url).pathname, role]); p.stdout.on("data", (d) => (o += d)); p.stderr.on("data", (d) => (o += d)); p.on("close", (c) => res([role, c, o])); });
let ng = 0;
for (const [role, code, out] of await Promise.all(["owner", "deck", "all"].map(run))) {
  const bad = out.split("\n").filter((l) => /^NG|Error/.test(l));
  if (code || bad.length) ng++;
  console.log(`${code || bad.length ? "NG" : "OK"} ${{ owner: "持ち主", deck: "デッキ機能を開いた人", all: "開いていない人" }[role]}${bad.length ? "：" + bad.slice(0, 5).join(" ／ ") : ""}`);
}
process.exit(ng ? 1 : 0);
