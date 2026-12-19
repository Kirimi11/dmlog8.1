// すべてのテスト（tools/*-test.mjs）をまとめて走らせる：npm test（または node tools/run-tests.mjs [名前の一部…]）
// 各テストを別の node で動かし、終了コードと「NG」の行を数える。1本でも NG があれば終了コード 1。
// 担当 spec：docs/engine-spec/03-implementation-contract.md の「変更したら必ず走らせる」の入口。
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const want = process.argv.slice(2);
const files = fs.readdirSync(dir).filter((f) => f.endsWith("-test.mjs") && (!want.length || want.some((w) => f.includes(w)))).sort();
const LIMIT = 4; // 同時に走らせる数
const results = [];

const runOne = (f) => new Promise((resolve) => {
  const t0 = Date.now();
  const p = spawn(process.execPath, [path.join(dir, f)], { cwd: path.join(dir, ".."), stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  p.stdout.on("data", (d) => (out += d));
  p.stderr.on("data", (d) => (out += d));
  p.on("close", (code) => {
    const lines = out.split("\n");
    const ng = lines.filter((l) => /^NG\s/.test(l) && !/^NG \d+$/.test(l.trim()));
    const ok = lines.filter((l) => /^OK\s/.test(l)).length;
    resolve({ f, code, ok, ng, ms: Date.now() - t0, tail: code ? lines.slice(-15).join("\n") : "" });
  });
});

let i = 0;
const worker = async () => { while (i < files.length) results.push(await runOne(files[i++])); };
await Promise.all(Array.from({ length: Math.min(LIMIT, files.length) }, worker));
results.sort((a, b) => a.f.localeCompare(b.f));

let bad = 0;
for (const r of results) {
  const fail = r.code !== 0 || r.ng.length > 0;
  if (fail) bad++;
  console.log(`${fail ? "NG " : "OK "} ${r.f}  (OK ${r.ok}${r.ng.length ? ` / NG ${r.ng.length}` : ""}, ${r.ms}ms)`);
  if (fail) {
    r.ng.slice(0, 10).forEach((l) => console.log("     " + l));
    if (!r.ng.length && r.tail) console.log(r.tail.split("\n").map((l) => "     " + l).join("\n"));
  }
}
console.log(`\n${results.length} 本中 ${bad ? `${bad} 本が NG` : "すべて OK"}`);
process.exit(bad ? 1 : 0);
