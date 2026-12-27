// 場面のファイルを全部流す：node tools/qa/all.mjs <出力の場所> [同時に流す数=4] [最長の秒数]
//   1つの node で30件流すとメモリが足りなくなるので、8件ずつに分ける。done.txt に終わった組が残り、同じ場所を渡すと続きから（NG の組も done に入り、ng.txt に出る）
import { spawn } from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const dir = path.dirname(fileURLToPath(import.meta.url)), out = process.argv[2], P = +(process.argv[3] || 4), end = Date.now() + 1000 * (+process.argv[4] || 1e9);
fs.mkdirSync(out, { recursive: true });
const F = (n) => path.join(out, n), done = new Set(fs.existsSync(F("done.txt")) ? fs.readFileSync(F("done.txt"), "utf8").split("\n").filter(Boolean) : []), jobs = [];
let all = 0;
for (const f of fs.readdirSync(dir).filter((x) => /^s-.*\.mjs$/.test(x)).sort()) {
  const n = (await import(path.join(dir, f))).default?.length || 0, k = Math.max(1, Math.ceil(n / 8));
  all += n;
  for (let i = 0; i < k; i++) if (!done.has(`${f} ${i}/${k}`)) jobs.push([f, i, k, n]);
}
console.log(`場面 ${all}件・残り ${jobs.length}組`);
const one = ([f, i, k]) => new Promise((ok) => {
  const p = spawn(process.execPath, [path.join(dir, "run.mjs"), f, "@" + i], { env: { ...process.env, N: k }, stdio: ["ignore", "pipe", "pipe"] }); let t = "", e = "";
  p.stdout.on("data", (d) => (t += d)); p.stderr.on("data", (d) => (e += d));
  p.on("close", (c) => { fs.appendFileSync(F("ok.txt"), (t.match(/^OK .*/gm) || []).map((l) => f + " " + l + "\n").join("")); if (/^NG /m.test(t) || c) fs.appendFileSync(F("ng.txt"), `## ${f} ${i}/${k} code ${c}\n${t.split("\n").filter((l) => !/^OK /.test(l)).join("\n")}\n${e.slice(-600)}\n`); fs.appendFileSync(F("done.txt"), `${f} ${i}/${k}\n`); ok(); });
});
await Promise.all(Array.from({ length: P }, async () => { while (jobs.length && Date.now() < end) await one(jobs.shift()); }));
console.log(`残り ${jobs.length}組・OK ${fs.existsSync(F("ok.txt")) ? fs.readFileSync(F("ok.txt"), "utf8").trim().split("\n").length : 0}件・NG ${fs.existsSync(F("ng.txt")) ? (fs.readFileSync(F("ng.txt"), "utf8").match(/^NG .*/gm) || []).length : 0}件`);
