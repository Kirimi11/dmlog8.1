// 担当 tsweep：全カードの誘発の点検をまとめて流す：node tools/sweep/run-sweep.mjs（JSDOM=jsdom の場所、N=本数、OUTDIR=結果の場所）
// esbuild で SoloPlay.jsx をまとめ、カードの一覧を N 本に分けて tools/sweep/sweep.mjs を並べて流す。結果は OUTDIR/part-*.jsonl → summarize.mjs
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const R = new URL("../..", import.meta.url).pathname;
const N = +(process.env.N || 4);
const OUT = process.env.OUTDIR || "/tmp/sweep";
fs.mkdirSync(OUT, { recursive: true });
const bundle = path.join(OUT, "bundle.mjs");
const b = spawnSync(path.join(R, "node_modules/.bin/esbuild"), ["tools/ui/harness.jsx", "--bundle", "--format=esm", "--platform=node", `--outfile=${bundle}`, "--jsx=automatic", "--loader:.png=dataurl", "--loader:.svg=dataurl", "--loader:.jpg=dataurl", "--loader:.webp=dataurl", '--define:import.meta.env={"BASE_URL":"/","PROD":false,"DEV":true,"MODE":"test"}', "--log-level=error"], { cwd: R, encoding: "utf8" });
if (b.status) { console.log("build NG", b.stderr); process.exit(1); }
const names = JSON.parse(fs.readFileSync(process.env.NAMESFILE || path.join(R, "tools/sweep/names.json"), "utf8"));
const CH = +(process.env.CHUNK || 600);
const jobs = [];
for (let i = 0; i < names.length; i += CH) jobs.push([i, Math.min(names.length, i + CH)]);
let next = 0, done = 0;
const t0 = Date.now();
await new Promise((res) => {
  const go = () => {
    if (next >= jobs.length) { if (done === jobs.length) res(); return; }
    const [a, z] = jobs[next++];
    const p = spawn(process.execPath, ["tools/sweep/sweep.mjs"], { cwd: R, env: { ...process.env, BUNDLE: bundle, FROM: a, TO: z, OUT: path.join(OUT, `part-${String(a).padStart(5, "0")}.jsonl`) }, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    const kill = setTimeout(() => p.kill("SIGKILL"), 30 * 60 * 1000);
    p.on("exit", (code) => { clearTimeout(kill); done++; console.log(`${a}-${z} code${code} ${err.trim().split("\n").slice(-1)[0] || ""} (${done}/${jobs.length}, ${Math.round((Date.now() - t0) / 1000)}s)`); go(); if (done === jobs.length) res(); });
  };
  for (let i = 0; i < N; i++) go();
});
