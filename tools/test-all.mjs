// tools/*-test.mjs をまとめて動かし、失敗したものだけを短く出す（Claude Code 用：全部の出力は約20万字あるので読ませない）
// 使い方:
//   node tools/test-all.mjs              … 全部（約30秒）
//   node tools/test-all.mjs cpu mera     … ファイル名にことばを含むテストだけ
//   node tools/test-all.mjs --list       … テストの一覧
// 失敗の判定: 終了コードが0以外、または出力に「NG」で始まる行がある、または最後の行に「ALL OK」がない
// 失敗したテストは NG の行（最大15行）と最後の5行だけを出す。全文は /tmp/dmlog-tests/<名前>.log
import { readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { cpus } from "node:os";

const dir = new URL("./", import.meta.url);
const args = process.argv.slice(2);
const all = readdirSync(dir).filter((f) => f.endsWith("-test.mjs")).sort();
if (args.includes("--list")) { console.log(all.join("\n")); process.exit(0); }
const words = args.filter((a) => !a.startsWith("--"));
const files = words.length ? all.filter((f) => words.some((w) => f.includes(w))) : all;
if (!files.length) { console.log("該当するテストがありません（--list で一覧）"); process.exit(1); }
const out = "/tmp/dmlog-tests";
mkdirSync(out, { recursive: true });

const run = (f) => new Promise((res) => {
  const p = spawn(process.execPath, [new URL(f, dir).pathname], { cwd: new URL("../", dir).pathname });
  let buf = "";
  const t = setTimeout(() => { buf += "\n(タイムアウト 180秒)"; p.kill("SIGKILL"); }, 180000);
  p.stdout.on("data", (d) => (buf += d));
  p.stderr.on("data", (d) => (buf += d));
  p.on("close", (code) => {
    clearTimeout(t);
    writeFileSync(`${out}/${f}.log`, buf);
    const lines = buf.trim().split("\n");
    const ng = lines.filter((l) => /^\s*NG\b/.test(l) || /\bNG \d+/.test(l));
    const ok = code === 0 && !ng.length && /ALL OK/.test(lines[lines.length - 1] || "");
    res({ f, ok, code, ng, tail: lines.slice(-5) });
  });
});

const t0 = Date.now();
const results = [];
const q = files.slice();
const n = Math.max(1, Math.min(4, cpus().length));
await Promise.all(Array.from({ length: n }, async () => { while (q.length) results.push(await run(q.shift())); }));
const bad = results.filter((r) => !r.ok).sort((a, b) => a.f.localeCompare(b.f));
for (const r of bad) {
  console.log(`\n✗ ${r.f}（終了コード ${r.code}）`);
  r.ng.slice(0, 15).forEach((l) => console.log("  " + l.slice(0, 300)));
  if (r.ng.length > 15) console.log(`  …ほか ${r.ng.length - 15} 行`);
  console.log("  [最後の行]"); r.tail.forEach((l) => console.log("  " + l.slice(0, 300)));
}
console.log(`\nテスト ${results.length}本：成功 ${results.length - bad.length} / 失敗 ${bad.length}（${Math.round((Date.now() - t0) / 1000)}秒）${bad.length ? ` 全文は ${out}/` : ""}`);
process.exit(bad.length ? 1 : 0);
