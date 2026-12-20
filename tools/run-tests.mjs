// すべてのテスト（tools/*-test.mjs）をまとめて走らせる：npm test（または node tools/run-tests.mjs [名前の一部…]）
// 各テストを別の node で動かし、終了コードと「NG」の行を数える。1本でも NG があれば終了コード 1。
// 出力を短くするため、全部を走らせたときは NG の本だけを出す（-v で全部の本を1行ずつ。名前を渡したときは全部出す）。
// 担当 spec：docs/engine-spec/03-implementation-contract.md の「変更したら必ず走らせる」の入口。
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const verbose = args.includes("-v");
const want = args.filter((a) => a !== "-v");
const showAll = verbose || want.length > 0;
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
  if (!fail && !showAll) continue;
  console.log(`${fail ? "NG " : "OK "} ${r.f}  (OK ${r.ok}${r.ng.length ? ` / NG ${r.ng.length}` : ""}, ${r.ms}ms)`);
  if (fail) {
    r.ng.slice(0, 10).forEach((l) => console.log("     " + l));
    if (!r.ng.length && r.tail) console.log(r.tail.split("\n").map((l) => "     " + l).join("\n"));
  }
}
const okSum = results.reduce((n, r) => n + r.ok, 0);
const slow = [...results].sort((a, b) => b.ms - a.ms).slice(0, 2).map((r) => `${r.f.replace("-test.mjs", "")} ${(r.ms / 1000).toFixed(1)}秒`).join("・");
console.log(`${showAll ? "\n" : ""}${results.length} 本中 ${bad ? `${bad} 本が NG` : "すべて OK"}（OK の行 ${okSum}。遅い順：${slow}）`);
process.exit(bad ? 1 : 0);
